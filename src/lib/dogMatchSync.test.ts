import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { from, maybeSingle, upsert } = vi.hoisted(() => ({ from: vi.fn(), maybeSingle: vi.fn(), upsert: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));

import { fetchRemote, pushRemote, isEmptyStore, pickWinner, ProfileAccountConflict } from "./dogMatchSync";
import { createProfile, type DogProfileStore } from "./dogMatch";

function store(name: string, updatedAt?: number): DogProfileStore {
  const p = createProfile({ name });
  return { profiles: [p], activeId: p.id, updatedAt };
}

describe("dogMatchSync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const saved = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => { saved.set(key, value); },
    } });
    from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle }) }), upsert });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("does not mistake a failed remote read for an empty account", async () => {
    const error = { code: "42501", message: "permission denied" };
    maybeSingle.mockResolvedValue({ data: null, error });
    await expect(fetchRemote("owner")).rejects.toEqual(error);
    maybeSingle.mockResolvedValue({ data: null, error: null });
    await expect(fetchRemote("owner")).resolves.toBeNull();
  });

  it("does not acknowledge a rejected profile write as synced", async () => {
    const profile = store("Vilma", 10);
    const error = { code: "42501", message: "permission denied" };
    upsert.mockResolvedValue({ error });
    await expect(pushRemote("owner", profile)).rejects.toEqual(error);
    upsert.mockResolvedValue({ error: null });
    await expect(pushRemote("owner", profile)).resolves.toBeUndefined();
    expect(upsert).toHaveBeenLastCalledWith({ user_id: "owner", store: profile }, { onConflict: "user_id" });
  });

  it("never uploads the previous account's local profiles into another account", async () => {
    const firstAccount = store("A:s hund", 100);
    const localJson = JSON.stringify(firstAccount);
    window.localStorage.setItem("am_match_dog_profiles", localJson);
    upsert.mockResolvedValue({ error: null });
    await pushRemote("account-a", firstAccount);
    await expect(pushRemote("account-b", firstAccount)).rejects.toBeInstanceOf(ProfileAccountConflict);
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert.mock.calls[0][0].user_id).toBe("account-a");
    expect(window.localStorage.getItem("am_match_dog_profiles")).toBe(localJson);
    expect(window.localStorage.getItem("am_match_dog_profiles_owner")).toBe("account-a");
  });

  it("does not upload when the device cannot persist the account binding", async () => {
    vi.stubGlobal("window", { localStorage: { getItem: () => null, setItem: () => { throw new Error("Storage blocked"); } } });
    await expect(pushRemote("owner", store("Vilma", 10))).rejects.toThrow("Storage blocked");
    expect(upsert).not.toHaveBeenCalled();
  });

  it("does not replace an unreadable remote store as though the account were empty", async () => {
    maybeSingle.mockResolvedValue({ data: { store: { broken: true } }, error: null });
    await expect(fetchRemote("owner")).rejects.toThrow("Kontots hundprofiler kunde inte läsas.");
    expect(upsert).not.toHaveBeenCalled();
  });

  it("ser en orörd standardprofil som tom", () => {
    expect(isEmptyStore(store(""))).toBe(true);
    expect(isEmptyStore(store("Vilma"))).toBe(false);
    expect(isEmptyStore(store("", 5))).toBe(false);
    const custom = store("");
    custom.profiles[0].size = "XL";
    expect(isEmptyStore(custom)).toBe(false);
  });

  it("behåller lokalt när kontot saknar profiler", () => {
    const local = store("Vilma", 10);
    expect(pickWinner(local, null)).toEqual({ winner: local, source: "local" });
  });

  it("hämtar kontots profiler när lokalt är tomt", () => {
    const remote = store("Bosse", 1);
    expect(pickWinner(store(""), remote).source).toBe("remote");
  });

  it("låter senaste ändringen vinna", () => {
    expect(pickWinner(store("Vilma", 10), store("Bosse", 20)).source).toBe("remote");
    expect(pickWinner(store("Vilma", 30), store("Bosse", 20)).source).toBe("local");
  });
});
