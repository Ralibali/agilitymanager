import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TrainingDraftController } from "./trainingDraftController";
import {
  draftKey,
  type DraftContent,
  type DraftRecord,
  type DraftRepository,
} from "./trainingDrafts";
import { parseSession, type TrainingSession } from "./trainingPlans";

const session = (id = "session-one"): TrainingSession => ({
  id,
  title: "Slalomingångar",
  dog: "Molly",
  date: "2026-12-15",
  goal: "Lugn ingång från båda sidor",
  course: { name: "Bana 1", href: "/banplanerare?template=one" },
  completed: false,
  reflection: "",
  nextStep: "",
  videoUrl: "",
});

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}

// Models the repository contract: detached values, serialized transactions,
// revision checks before callbacks, and no stored change if a write fails.
// Pausing a transaction makes races deterministic without a browser or sleeps.
class MemoryDraftRepository implements DraftRepository {
  private records = new Map<string, DraftRecord>();
  private writes: Promise<unknown> = Promise.resolve();
  private clock = 0;
  private nextPause: { entered: ReturnType<typeof deferred>; released: ReturnType<typeof deferred> } | undefined;
  private nextFailure: Error | undefined;

  pauseNextWrite() {
    const entered = deferred();
    const released = deferred();
    this.nextPause = { entered, released };
    return { entered: entered.promise, release: released.resolve };
  }

  failNextWriteAfterCallback(error: Error) { this.nextFailure = error; }

  async list(owner: string): Promise<DraftRecord[]> {
    await this.writes;
    return structuredClone([...this.records.values()].filter((record) => record.owner === owner));
  }

  async read(owner: string, sessionId: string): Promise<DraftRecord | null> {
    await this.writes;
    return structuredClone(this.records.get(draftKey(owner, sessionId)) ?? null);
  }

  write(owner: string, sessionId: string, revision: number, content: DraftContent | null,
    beforeWrite?: () => void): Promise<DraftRecord> {
    const pause = this.nextPause;
    const failure = this.nextFailure;
    this.nextPause = undefined;
    this.nextFailure = undefined;
    const copied = content ? structuredClone({
      session: content.session, base: content.base, source: content.source,
    }) : null;
    const pending = this.writes.then(async () => {
      pause?.entered.resolve();
      if (pause) await pause.released.promise;
      const key = draftKey(owner, sessionId);
      const current = this.records.get(key);
      if ((current?.revision ?? 0) !== revision) throw new Error("Utkastet har ändrats i en annan flik.");
      const next: DraftRecord = {
        version: 1, key, owner, sessionId, revision: revision + 1,
        updatedAt: ++this.clock, content: copied,
      };
      beforeWrite?.();
      if (failure) throw failure;
      this.records.set(key, next);
      return structuredClone(next);
    });
    this.writes = pending.catch(() => undefined);
    return pending;
  }
}

async function start(repository: DraftRepository, owner = "account:alice",
  initial: { session: TrainingSession; source: string } | null = null) {
  const controller = new TrainingDraftController(repository, owner);
  const ready = new Promise<void>((resolve) => {
    const unsubscribe = controller.subscribe(() => {
      if (controller.getSnapshot().ready) { unsubscribe(); resolve(); }
    });
  });
  controller.initialize(initial);
  await ready;
  return controller;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

describe("training draft lifecycle", () => {
  it("restores unfinished text and its source without applying explicit-save validation", async () => {
    const repository = new MemoryDraftRepository();
    const unfinished = { ...session(), title: "", date: "", goal: "  påbörjat mål\n", videoUrl: "https://" };
    expect(parseSession(unfinished)).toBeNull();
    const first = await start(repository, "account:alice", { session: unfinished, source: "planner:one" });
    first.change("reflection", "  första raden\nandra raden  ");
    expect(await first.flush()).toBe(true);

    const restored = await start(repository, "account:alice", { session: session("new-id"), source: "planner:one" });
    expect(restored.getSnapshot().editor).toMatchObject({
      session: { ...unfinished, reflection: "  första raden\nandra raden  " },
      source: "planner:one", base: null, dirty: true,
    });
    expect(restored.hasUnprotectedChanges()).toBe(false);
  });

  it.each(["save", "discard"] as const)(
    "does not resurrect a draft when %s follows an in-flight flush and another queued flush",
    async (action) => {
      const repository = new MemoryDraftRepository();
      const controller = await start(repository);
      const base = session();
      await controller.open(base, base);
      controller.change("goal", "Texten som ska avslutas");
      const held = repository.pauseNextWrite();
      const firstFlush = controller.flush();
      await held.entered;

      const commit = vi.fn((value: TrainingSession) => value);
      const terminal = action === "save" ? controller.save(commit) : controller.discard();
      const trailingFlush = controller.flush();
      held.release();
      expect(await Promise.all([firstFlush, terminal, trailingFlush])).toEqual([true, true, true]);
      await vi.advanceTimersByTimeAsync(1_000);

      const stored = await repository.read("account:alice", base.id);
      expect(stored?.content).toBeNull();
      expect(stored?.revision).toBeGreaterThan(1);
      expect(controller.getSnapshot().drafts).toEqual([]);
      if (action === "save") {
        expect(commit).toHaveBeenCalledExactlyOnceWith({ ...base, goal: "Texten som ska avslutas" }, base);
        expect(controller.getSnapshot().editor?.dirty).toBe(false);
      } else {
        expect(commit).not.toHaveBeenCalled();
        expect(controller.getSnapshot().editor).toBeNull();
      }
      expect((await start(repository)).getSnapshot().editor).toBeNull();
    },
  );

  it("keeps text typed during a write and autosaves that newer text for recovery", async () => {
    const repository = new MemoryDraftRepository();
    const controller = await start(repository);
    await controller.open(session(), session());
    controller.change("goal", "Första texten");
    const held = repository.pauseNextWrite();
    const firstFlush = controller.flush();
    await held.entered;
    controller.change("goal", "Senaste texten medan lagringen väntar");
    held.release();
    expect(await firstFlush).toBe(true);

    expect(controller.getSnapshot().editor?.session.goal).toBe("Senaste texten medan lagringen väntar");
    expect(controller.hasUnprotectedChanges()).toBe(true);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await controller.flush()).toBe(true);
    expect(controller.hasUnprotectedChanges()).toBe(false);
    expect((await start(repository)).getSnapshot().editor?.session.goal).toBe("Senaste texten medan lagringen väntar");
  });

  it("isolates accounts with the same session id and keeps each account's sessions separate", async () => {
    const repository = new MemoryDraftRepository();
    const alice = await start(repository);
    await alice.open(session(), null);
    alice.change("goal", "Alices första pass");
    await alice.flush();

    const bob = await start(repository, "account:bob");
    expect(bob.getSnapshot().editor).toBeNull();
    expect(bob.getSnapshot().drafts).toEqual([]);
    await bob.open(session(), null);
    bob.change("goal", "Bobs pass med samma id");
    await bob.flush();

    await alice.open(session("session-two"), null);
    alice.change("goal", "Alices andra pass");
    await alice.flush();
    const restoredAlice = await start(repository);
    const restoredBob = await start(repository, "account:bob");
    expect(restoredAlice.getSnapshot().drafts.map((draft) => draft.sessionId).sort())
      .toEqual(["session-one", "session-two"]);
    expect(restoredBob.getSnapshot().drafts.map((draft) => draft.sessionId)).toEqual(["session-one"]);
    expect(restoredBob.getSnapshot().editor?.session.goal).toBe("Bobs pass med samma id");
    expect(await restoredAlice.resume("session-one")).toBe(true);
    expect(restoredAlice.getSnapshot().editor?.session.goal).toBe("Alices första pass");
    expect(await restoredAlice.resume("session-two")).toBe(true);
    expect(restoredAlice.getSnapshot().editor?.session.goal).toBe("Alices andra pass");
  });

  it("preserves the original saved base through recovery and passes it to explicit save", async () => {
    const repository = new MemoryDraftRepository();
    const controller = await start(repository);
    const base = session();
    await controller.open(base, base);
    controller.change("goal", "Ändrat mål");
    await controller.flush();
    const restored = await start(repository);
    expect(restored.getSnapshot().editor?.base).toEqual(base);
    const saved = { ...base, goal: "Ändrat mål", completed: true };
    const commit = vi.fn(() => saved);
    expect(await restored.save(commit)).toBe(true);
    expect(commit).toHaveBeenCalledExactlyOnceWith({ ...base, goal: "Ändrat mål" }, base);
    expect(restored.getSnapshot().editor).toMatchObject({ session: saved, base: saved, dirty: false });
    expect((await repository.read("account:alice", base.id))?.content).toBeNull();
  });

  it("keeps a recoverable draft when the explicit history commit fails", async () => {
    const repository = new MemoryDraftRepository();
    const controller = await start(repository);
    const base = session();
    await controller.open(base, base);
    controller.change("goal", "Ska finnas kvar efter kvotfel");
    await controller.flush();
    const before = await repository.read("account:alice", base.id);
    const commit = vi.fn(() => { throw new Error("Historiken kunde inte sparas"); });
    expect(await controller.save(commit)).toBe(false);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(controller.getSnapshot()).toMatchObject({
      busy: false, error: "Historiken kunde inte sparas",
      editor: { session: { goal: "Ska finnas kvar efter kvotfel" }, base, dirty: true },
    });
    expect(await repository.read("account:alice", base.id)).toEqual(before);
    expect((await start(repository)).getSnapshot().editor?.session.goal).toBe("Ska finnas kvar efter kvotfel");
  });

  it("reports a saved history but failed draft cleanup without losing the text or original base", async () => {
    const repository = new MemoryDraftRepository();
    const controller = await start(repository);
    const base = session();
    await controller.open(base, base);
    controller.change("goal", "Sparat i historiken");
    await controller.flush();
    const before = await repository.read("account:alice", base.id);
    let history: TrainingSession | null = null;
    const commit = vi.fn((value: TrainingSession) => { history = value; return value; });
    repository.failNextWriteAfterCallback(new Error("IDB transaction aborted"));

    expect(await controller.save(commit)).toBe(false);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(history).toEqual({ ...base, goal: "Sparat i historiken" });
    expect(controller.getSnapshot().error).toContain("Passet sparades, men utkastet kunde inte rensas");
    expect(controller.getSnapshot().editor).toMatchObject({
      session: { goal: "Sparat i historiken" }, base, dirty: true,
    });
    expect(await repository.read("account:alice", base.id)).toEqual(before);
  });

  it("rejects a stale controller's flush, commit and discard while keeping both tabs' text", async () => {
    const repository = new MemoryDraftRepository();
    const first = await start(repository);
    await first.open(session(), null);
    const stale = await start(repository);
    first.change("goal", "Nyare text i den första fliken");
    await first.flush();
    const newer = await repository.read("account:alice", "session-one");

    stale.change("goal", "Min osparade text i den andra fliken");
    expect(await stale.flush()).toBe(false);
    const commit = vi.fn((value: TrainingSession) => value);
    expect(await stale.save(commit)).toBe(false);
    expect(await stale.discard()).toBe(false);
    expect(commit).not.toHaveBeenCalled();
    expect(stale.getSnapshot().editor?.session.goal).toBe("Min osparade text i den andra fliken");
    expect(stale.hasUnprotectedChanges()).toBe(true);
    expect(stale.getSnapshot().error).toContain("annan flik");
    expect(await repository.read("account:alice", "session-one")).toEqual(newer);
    expect((await start(repository)).getSnapshot().editor?.session.goal).toBe("Nyare text i den första fliken");
  });

  it.each(["save", "discard"] as const)(
    "does not let a revision-zero tab recreate a session after another tab's %s",
    async (action) => {
      const repository = new MemoryDraftRepository();
      const first = await start(repository);
      const stale = await start(repository);
      const base = session();
      await first.open(base, base);
      await stale.open(base, base);
      expect(await (action === "save" ? first.save((value) => value) : first.discard())).toBe(true);
      const tombstone = await repository.read("account:alice", base.id);
      expect(tombstone?.content).toBeNull();

      stale.change("reflection", "Text från den gamla fliken");
      expect(await stale.flush()).toBe(false);
      const commit = vi.fn((value: TrainingSession) => value);
      expect(await stale.save(commit)).toBe(false);
      expect(commit).not.toHaveBeenCalled();
      expect(stale.getSnapshot().editor?.session.reflection).toBe("Text från den gamla fliken");
      expect(await repository.read("account:alice", base.id)).toEqual(tombstone);
      expect((await start(repository)).getSnapshot().drafts).toEqual([]);
    },
  );
});
