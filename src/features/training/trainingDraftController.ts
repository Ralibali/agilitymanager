import { type TrainingSession } from "./trainingPlans";
import { type DraftContent, type DraftRecord, type DraftRepository } from "./trainingDrafts";

interface Editor extends DraftContent {
  revision: number;
  dirty: boolean;
  persisted: string | null;
}
interface DraftState {
  ready: boolean;
  busy: boolean;
  editor: Editor | null;
  drafts: DraftRecord[];
  error: string;
  manual: boolean;
}
const fingerprint = ({ session, base, source }: DraftContent) => JSON.stringify({ session, base, source });
const message = (error: unknown) => error instanceof Error ? error.message : "Utkastet kunde inte sparas. Din text finns kvar här.";

/** Local, account-bound draft lifecycle. A single queue orders autosave, flush,
 * explicit save and discard. No queued write can resurrect a cleared draft. */
export class TrainingDraftController {
  private state: DraftState = { ready: false, busy: false, editor: null, drafts: [], error: "", manual: false };
  private listeners = new Set<() => void>();
  private queue: Promise<unknown> = Promise.resolve();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private started = false;
  private initial: { session: TrainingSession; source: string } | null = null;
  private readonly repository: DraftRepository;
  private readonly owner: string;

  constructor(repository: DraftRepository, owner: string) {
    this.repository = repository;
    this.owner = owner;
  }
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private update(patch: Partial<DraftState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }
  private run<T>(operation: () => Promise<T>): Promise<T> {
    const pending = this.queue.then(operation, operation);
    this.queue = pending.catch(() => undefined);
    return pending;
  }
  private cancelTimer() { clearTimeout(this.timer); this.timer = undefined; }
  private schedule() {
    this.cancelTimer();
    if (this.state.manual) return;
    this.timer = setTimeout(() => { void this.flush(); }, 400);
  }
  private remember(record: DraftRecord) {
    const drafts = this.state.drafts.filter((draft) => draft.sessionId !== record.sessionId);
    if (record.content) drafts.push(record);
    this.update({ drafts: drafts.sort((a, b) => b.updatedAt - a.updatedAt) });
  }
  private restore(record: DraftRecord): Editor {
    return { ...record.content!, revision: record.revision, dirty: true, persisted: fingerprint(record.content!) };
  }
  initialize(initial: { session: TrainingSession; source: string } | null) {
    if (this.started) return;
    this.started = true;
    this.initial = initial;
    void this.run(async () => {
      try {
        const drafts = (await this.repository.list(this.owner)).filter((record) => record.content)
          .sort((a, b) => b.updatedAt - a.updatedAt);
        const recovered = initial
          ? drafts.find((record) => record.content?.source === initial.source)
          : drafts[0];
        const editor = recovered ? this.restore(recovered) : initial ? {
          session: initial.session, base: null, source: initial.source, revision: 0, dirty: true, persisted: null,
        } : null;
        this.update({ ready: true, drafts, editor });
        if (editor && !editor.persisted) this.schedule();
      } catch (error) { this.update({ error: message(error) }); }
    });
  }
  continueWithoutRecovery() {
    if (this.state.ready || !this.state.error) return;
    this.update({ ready: true, manual: true, editor: this.initial ? {
      session: this.initial.session, source: this.initial.source, base: null,
      revision: 0, dirty: true, persisted: null,
    } : null });
  }
  change<K extends keyof TrainingSession>(key: K, value: TrainingSession[K]) {
    const editor = this.state.editor;
    if (!editor || this.state.busy) return;
    this.update({ editor: { ...editor, session: { ...editor.session, [key]: value }, dirty: true } });
    this.schedule();
  }
  private async flushNow() {
    if (this.state.manual) return;
    const captured = this.state.editor;
    if (!captured?.dirty || fingerprint(captured) === captured.persisted) return;
    const record = await this.repository.write(this.owner, captured.session.id, captured.revision, captured);
    const latest = this.state.editor;
    if (latest?.session.id === captured.session.id) {
      // Text typed while IDB was writing stays in the editor; only its storage
      // revision advances. The next queued flush will save the newer text.
      this.update({ editor: { ...latest, revision: record.revision, persisted: fingerprint(captured) }, error: "" });
    }
    this.remember(record);
  }
  flush = (): Promise<boolean> => {
    this.cancelTimer();
    return this.run(async () => {
      try { await this.flushNow(); return true; }
      catch (error) { this.update({ error: message(error) }); return false; }
    });
  };
  hasUnprotectedChanges = () => Boolean(this.state.editor?.dirty
    && fingerprint(this.state.editor) !== this.state.editor.persisted);

  async open(session: TrainingSession, base: TrainingSession | null): Promise<boolean> {
    return this.exclusive(async () => {
      if (this.state.manual && this.state.editor?.dirty) throw new Error("Spara eller kassera det öppna passet först. Utkastskyddet är inte tillgängligt.");
      await this.flushNow();
      const record = this.state.manual ? null : await this.repository.read(this.owner, session.id);
      const editor: Editor = record?.content ? this.restore(record) : {
        session, base, source: null, revision: record?.revision ?? 0,
        dirty: base === null, persisted: null,
      };
      this.update({ editor, error: this.state.manual ? this.state.error : "" });
      if (editor.dirty && !editor.persisted) await this.flushNow();
    });
  }
  async resume(sessionId: string): Promise<boolean> {
    return this.exclusive(async () => {
      await this.flushNow();
      const record = await this.repository.read(this.owner, sessionId);
      if (!record?.content) throw new Error("Utkastet har avslutats i en annan flik. Ladda om för att se aktuella pass.");
      this.update({ editor: this.restore(record), error: "" });
      this.remember(record);
    });
  }
  async close(): Promise<boolean> {
    return this.exclusive(async () => {
      if (this.state.manual && this.state.editor?.dirty) throw new Error("Spara eller kassera det öppna passet först. Utkastskyddet är inte tillgängligt.");
      await this.flushNow(); this.update({ editor: null });
    });
  }
  async discard(): Promise<boolean> {
    return this.exclusive(async () => {
      const current = this.state.editor;
      if (!current) return;
      if (this.state.manual) { this.update({ editor: null, error: "" }); return; }
      const record = await this.repository.write(this.owner, current.session.id, current.revision, null);
      // Keep a text-free revision (tombstone). Physically deleting the record
      // would let an old tab with revision 0 recreate the discarded session.
      this.remember(record);
      this.update({ editor: null, error: "" });
    });
  }
  async save(commit: (session: TrainingSession, base: TrainingSession | null) => TrainingSession): Promise<boolean> {
    return this.exclusive(async () => {
      await this.flushNow();
      const current = this.state.editor;
      if (!current) return;
      if (this.state.manual) {
        const saved = commit(current.session, current.base);
        this.update({ editor: { ...current, session: saved, base: saved, dirty: false }, error: "" });
        return;
      }
      let saved: TrainingSession | undefined;
      try {
        const record = await this.repository.write(this.owner, current.session.id, current.revision, null, () => {
          saved = commit(current.session, current.base);
        });
        this.remember(record);
        this.update({ editor: {
          session: saved!, base: saved!, source: null, revision: record.revision, dirty: false, persisted: null,
        }, error: "" });
      } catch (error) {
        if (saved) throw new Error("Passet sparades, men utkastet kunde inte rensas. Utkastet finns kvar. Ladda om innan du fortsätter.");
        throw error;
      }
    });
  }
  private async exclusive(operation: () => Promise<void>): Promise<boolean> {
    if (!this.state.ready || this.state.busy) return false;
    this.cancelTimer();
    this.update({ busy: true });
    return this.run(async () => {
      try { await operation(); return true; }
      catch (error) { this.update({ error: message(error) }); return false; }
      finally { this.update({ busy: false }); }
    });
  }
}
