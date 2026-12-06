import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DogProfileStore } from "./dogMatch";

const { upsert } = vi.hoisted(() => ({ upsert: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ upsert }) } }));

const STORE_KEY = "am_match_dog_profiles";
const previous: DogProfileStore = {
  profiles: [{ id: "dog-1", name: "Rio", sport: "agility", agilityLevel: "Klass 1", hoopersLevel: "Startklass", size: "M" }],
  activeId: "dog-1",
  updatedAt: 1,
};

describe("dog profile storage failures", () => {
  let saved: Map<string, string>;
  let storage: { getItem: ReturnType<typeof vi.fn>; setItem: ReturnType<typeof vi.fn> };
  let profiles: typeof import("./dogMatch");

  beforeEach(async () => {
    vi.resetModules();
    vi.clearAllMocks();
    saved = new Map([[STORE_KEY, JSON.stringify(previous)]]);
    storage = {
      getItem: vi.fn((key: string) => saved.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => { saved.set(key, value); }),
    };
    vi.stubGlobal("window", Object.assign(new EventTarget(), { localStorage: storage }));
    vi.stubGlobal("CustomEvent", Event);
    profiles = await import("./dogMatch");
  });

  afterEach(() => vi.unstubAllGlobals());

  it("retains successive edits without announcing a save, then recovers on retry", () => {
    const savedEvent = vi.fn();
    const failedEvent = vi.fn();
    window.addEventListener("am:dog-profile", savedEvent);
    window.addEventListener(profiles.DOG_PROFILE_STORAGE_ERROR_EVENT, failedEvent);
    storage.setItem.mockImplementation(() => { throw new Error("Storage full"); });

    expect(profiles.writeProfileStore(profiles.patchActive(profiles.readProfileStore(), { name: "Rio Junior" }))).toBe(false);
    expect(profiles.writeProfileStore(profiles.patchActive(profiles.readProfileStore(), { size: "XL" }))).toBe(false);
    expect(profiles.readProfileStore().profiles[0]).toMatchObject({ name: "Rio Junior", size: "XL" });
    expect(saved.get(STORE_KEY)).toBe(JSON.stringify(previous));
    expect(profiles.hasUnsavedDogProfiles()).toBe(true);
    expect(savedEvent).not.toHaveBeenCalled();
    expect(failedEvent).toHaveBeenCalledTimes(2);

    storage.setItem.mockImplementation((key: string, value: string) => { saved.set(key, value); });
    expect(profiles.writeProfileStore(profiles.readProfileStore(), { keepTimestamp: true })).toBe(true);
    expect(JSON.parse(saved.get(STORE_KEY)!).profiles[0]).toMatchObject({ name: "Rio Junior", size: "XL" });
    expect(profiles.hasUnsavedDogProfiles()).toBe(false);
    expect(savedEvent).toHaveBeenCalledTimes(1);
  });

  it("does not report success when storage silently ignores a write", () => {
    const savedEvent = vi.fn();
    window.addEventListener("am:dog-profile", savedEvent);
    storage.setItem.mockImplementation(() => undefined);
    expect(profiles.writeProfileStore(profiles.patchActive(previous, { name: "Ny profil" }))).toBe(false);
    expect(profiles.readProfileStore().profiles[0].name).toBe("Ny profil");
    expect(savedEvent).not.toHaveBeenCalled();
  });

  it("keeps a successful full-store save when only the legacy compatibility copy fails", () => {
    storage.setItem.mockImplementation((key: string, value: string) => {
      if (key === "am_match_dog_profile") throw new Error("Legacy copy blocked");
      saved.set(key, value);
    });
    expect(profiles.writeProfileStore(profiles.patchActive(previous, { name: "Ny profil" }))).toBe(true);
    expect(profiles.hasUnsavedDogProfiles()).toBe(false);
    expect(JSON.parse(saved.get(STORE_KEY)!).profiles[0].name).toBe("Ny profil");
  });

  it("does not upload stale stored data while a newer local edit remains unsaved", async () => {
    storage.setItem.mockImplementation(() => { throw new Error("Storage full"); });
    profiles.writeProfileStore(profiles.patchActive(previous, { name: "Osparad ändring" }));
    const { pushRemote } = await import("./dogMatchSync");
    await expect(pushRemote("owner", previous)).rejects.toThrow("Hundprofilen kunde inte sparas");
    expect(upsert).not.toHaveBeenCalled();
    expect(profiles.readProfileStore().profiles[0].name).toBe("Osparad ändring");
  });
});
