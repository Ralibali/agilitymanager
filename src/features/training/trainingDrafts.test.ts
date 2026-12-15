import { describe, expect, it } from "vitest";
import { draftKey, draftOwner, parseDraftRecord, parseDraftSession } from "./trainingDrafts";
import { parseSession, type TrainingSession } from "./trainingPlans";

const unfinished: TrainingSession = {
  id: "pass-1", title: "", dog: "  Bea  ", date: "", goal: "", course: null,
  completed: false, reflection: " Sista anteckningen\n", nextStep: "", videoUrl: "https://",
};
const record = {
  version: 1, key: draftKey("guest", unfinished.id), owner: "guest", sessionId: unfinished.id,
  revision: 1, updatedAt: 123, content: { session: unfinished, base: null, source: null },
};

describe("training draft storage contract", () => {
  it("preserves unfinished text exactly without weakening explicit-save validation", () => {
    expect(parseSession(unfinished)).toBeNull();
    expect(parseDraftSession(unfinished)).toEqual(unfinished);
    expect(parseDraftRecord(record, "guest").content?.session).toEqual(unfinished);
    expect(parseDraftSession({ ...unfinished, date: "2026-1" })?.date).toBe("2026-1");
  });
  it("separates guests, accounts and session IDs without ambiguous delimiters", () => {
    expect(new Set([
      draftKey(draftOwner(null), "one"), draftKey(draftOwner("a"), "one"),
      draftKey(draftOwner("b"), "one"), draftKey(draftOwner("a"), "two"),
      draftKey("a:b", "c"), draftKey("a", "b:c"),
    ]).size).toBe(6);
  });
  it("rejects malformed, future and cross-owner records, including wrong base IDs", () => {
    for (const invalid of [
      { ...record, version: 2 }, { ...record, owner: "account:other" },
      { ...record, key: draftKey("guest", "other") }, { ...record, revision: 0 },
      { ...record, revision: 1.5 }, { ...record, updatedAt: NaN },
      { ...record, content: { ...record.content, session: { ...unfinished, goal: "x".repeat(2001) } } },
      { ...record, content: { ...record.content, base: { ...unfinished, id: "other", title: "T", goal: "G", date: "2026-12-14", videoUrl: "" } } },
    ]) expect(() => parseDraftRecord(invalid, "guest")).toThrow();
    expect(() => parseDraftRecord(record, "account:other")).toThrow();
  });
  it("keeps course links safe while accepting incomplete video input as text", () => {
    expect(parseDraftSession({ ...unfinished, course: { name: "Bana", href: "https://outside.test" } })).toBeNull();
    expect(parseDraftSession({ ...unfinished, videoUrl: "javascript:unfinished" })?.videoUrl).toBe("javascript:unfinished");
    expect(parseSession({ ...unfinished, title: "T", goal: "G", date: "2026-12-14", videoUrl: "javascript:unfinished" })).toBeNull();
  });
  it("keeps a valid tombstone with no session text after clearing", () => {
    expect(parseDraftRecord({ ...record, revision: 2, content: null }, "guest")).toEqual({ ...record, revision: 2, content: null });
  });
});
