// ── Synk av matchningsprofiler mot kontot, så de följer med mellan enheter ──
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  readProfileStore,
  sanitizeStore,
  writeProfileStore,
  DEFAULT_DOG_PROFILE,
  DOG_PROFILE_STORAGE_ERROR_EVENT,
  hasUnsavedDogProfiles,
  type DogProfileStore,
} from "./dogMatch";

export type SyncState = "off" | "syncing" | "synced" | "error" | "account-conflict";

const OWNER_KEY = "am_match_dog_profiles_owner";
type ProfileStorage = Pick<Storage, "getItem" | "setItem">;

export class ProfileAccountConflict extends Error {
  constructor() {
    super("Hundprofilerna på den här enheten hör till ett annat konto.");
  }
}

function assertLocalProfileSaved(): void {
  if (hasUnsavedDogProfiles()) throw new Error("Hundprofilen kunde inte sparas på den här enheten.");
}

/** Local profiles are never silently uploaded into a different signed-in account. */
export function assertProfileStoreOwner(userId: string, storage: ProfileStorage = window.localStorage): void {
  const owner = storage.getItem(OWNER_KEY);
  if (owner && owner !== userId) throw new ProfileAccountConflict();
  if (!owner) storage.setItem(OWNER_KEY, userId);
  if (storage.getItem(OWNER_KEY) !== userId) throw new Error("Kunde inte spara hundprofilernas kontokoppling.");
}

/** Sant om profillistan bara innehåller en orörd standardprofil. */
export function isEmptyStore(store: DogProfileStore): boolean {
  return (
    store.profiles.length === 1 &&
    store.profiles[0].name.trim() === "" &&
    store.profiles[0].sport === DEFAULT_DOG_PROFILE.sport &&
    store.profiles[0].agilityLevel === DEFAULT_DOG_PROFILE.agilityLevel &&
    store.profiles[0].hoopersLevel === DEFAULT_DOG_PROFILE.hoopersLevel &&
    store.profiles[0].size === DEFAULT_DOG_PROFILE.size &&
    typeof store.updatedAt !== "number"
  );
}

/**
 * Väljer vilken version som ska gälla när lokalt och konto skiljer sig.
 * Nyaste ändringen vinner; en tom lokal lista ger alltid plats åt kontots.
 */
export function pickWinner(
  local: DogProfileStore,
  remote: DogProfileStore | null,
): { winner: DogProfileStore; source: "local" | "remote" } {
  if (!remote) return { winner: local, source: "local" };
  if (isEmptyStore(local)) return { winner: remote, source: "remote" };
  const localAt = local.updatedAt ?? 0;
  const remoteAt = remote.updatedAt ?? 0;
  return remoteAt > localAt
    ? { winner: remote, source: "remote" }
    : { winner: local, source: "local" };
}

export async function fetchRemote(userId: string): Promise<DogProfileStore | null> {
  const { data, error } = await supabase
    .from("dog_match_profiles")
    .select("store")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const store = sanitizeStore(data.store);
  if (!store) throw new Error("Kontots hundprofiler kunde inte läsas.");
  return store;
}

export async function pushRemote(userId: string, store: DogProfileStore): Promise<void> {
  // Keep the guard at the write boundary, including retries and auth changes.
  assertLocalProfileSaved();
  assertProfileStoreOwner(userId);
  const { error } = await supabase.from("dog_match_profiles").upsert(
    {
      user_id: userId,
      store: JSON.parse(JSON.stringify(store)),
    },
    { onConflict: "user_id" },
  );
  if (error) throw error;
}

/**
 * Håller matchningsprofilerna i takt med kontot.
 * Utan inloggning görs ingenting — profilerna fungerar ändå lokalt.
 */
export function useDogProfileSync(): { state: SyncState } {
  const [state, setState] = useState<SyncState>("off");
  const userIdRef = useRef<string | null>(null);
  const lastPushedRef = useRef<string>("");

  useEffect(() => {
    let cancelled = false;
    let epoch = 0;
    let runningEpoch: number | null = null;
    let pending = false;
    let applyingRemote = false;

    const syncFor = async (userId: string, version: number) => {
      if (runningEpoch === version) { pending = true; return; }
      runningEpoch = version;
      const current = () => !cancelled && epoch === version && userIdRef.current === userId;
      try {
        do {
          pending = false;
          if (!current()) return;
          setState("syncing");
          assertLocalProfileSaved();
          assertProfileStoreOwner(userId);
          const remote = await fetchRemote(userId);
          if (!current()) return;
          assertLocalProfileSaved();
          // Read after the request so edits made while it was loading are retained.
          const local = readProfileStore();
          const { winner, source } = pickWinner(local, remote);
          const snapshot = source === "local"
            ? { ...winner, updatedAt: winner.updatedAt ?? Date.now() }
            : winner;
          applyingRemote = true;
          try {
            if (!writeProfileStore(snapshot, { keepTimestamp: true })) {
              throw new Error("Hundprofilen kunde inte sparas på den här enheten.");
            }
          }
          finally { applyingRemote = false; }
          // Verify before touching the account or acknowledging it.
          if (JSON.stringify(readProfileStore()) !== JSON.stringify(snapshot)) {
            throw new Error("Hundprofilen kunde inte sparas på den här enheten.");
          }
          if (!current()) return;
          if (source === "local") await pushRemote(userId, snapshot);
          if (!current()) return;
          assertLocalProfileSaved();
          // Only a successful write can be acknowledged. Queue later local edits
          // instead of allowing an older request to overwrite a newer one.
          lastPushedRef.current = JSON.stringify(snapshot);
          const saved = readProfileStore();
          if (JSON.stringify(saved) !== lastPushedRef.current) {
            // An edit can share a millisecond with the preceding snapshot.
            pending = true;
          }
        } while (pending && current());
        if (current()) setState("synced");
      } catch (error) {
        if (current()) setState(error instanceof ProfileAccountConflict ? "account-conflict" : "error");
      } finally {
        if (runningEpoch === version) runningEpoch = null;
      }
    };

    const handleLocalChange = () => {
      const userId = userIdRef.current;
      if (!userId || applyingRemote || cancelled) return;
      const snapshot = JSON.stringify(readProfileStore());
      if (snapshot === lastPushedRef.current) return;
      void syncFor(userId, epoch);
    };

    const acceptSession = (userId: string | null) => {
      if (cancelled) return;
      const changed = userId !== userIdRef.current;
      if (!changed) return;
      userIdRef.current = userId;
      lastPushedRef.current = "";
      const version = ++epoch;
      pending = false;
      if (!userId) { setState("off"); return; }
      // Supabase auth callbacks must finish before starting another API request.
      queueMicrotask(() => { if (!cancelled && version === epoch) void syncFor(userId, version); });
    };

    let authEventReceived = false;
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventReceived = true;
      acceptSession(session?.user?.id ?? null);
    });
    supabase.auth.getSession().then(({ data, error }) => {
      if (cancelled || authEventReceived) return;
      if (error) { setState("error"); return; }
      acceptSession(data.session?.user?.id ?? null);
    }).catch(() => { if (!cancelled && !authEventReceived) setState("error"); });

    const retry = () => { if (userIdRef.current) void syncFor(userIdRef.current, epoch); };
    const handleStorageError = () => {
      if (!cancelled && userIdRef.current) setState("error");
    };

    window.addEventListener("am:dog-profile", handleLocalChange);
    window.addEventListener(DOG_PROFILE_STORAGE_ERROR_EVENT, handleStorageError);
    window.addEventListener("online", retry);
    return () => {
      cancelled = true;
      userIdRef.current = null;
      sub.subscription.unsubscribe();
      window.removeEventListener("am:dog-profile", handleLocalChange);
      window.removeEventListener(DOG_PROFILE_STORAGE_ERROR_EVENT, handleStorageError);
      window.removeEventListener("online", retry);
    };
  }, []);

  return { state };
}
