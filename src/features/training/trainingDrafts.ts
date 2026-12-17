import { parseSession, parseTrainingCourse, type TrainingSession } from "./trainingPlans";

export const TRAINING_DRAFT_DB = "agilitymanager-training-drafts";
export const TRAINING_DRAFT_STORE = "drafts";
export const draftOwner = (userId: string | null) => userId ? `account:${userId}` : "guest";
export const draftKey = (owner: string, sessionId: string) => JSON.stringify([owner, sessionId]);

export interface DraftContent {
  session: TrainingSession;
  // The explicitly saved version on which these edits were based. A restored
  // draft must not silently replace a session changed since it was opened.
  base: TrainingSession | null;
  source: string | null;
}
export interface DraftRecord {
  version: 1;
  key: string;
  owner: string;
  sessionId: string;
  revision: number;
  updatedAt: number;
  content: DraftContent | null;
}
const text = (value: unknown, limit: number): value is string =>
  typeof value === "string" && value.length <= limit;

// Drafts intentionally accept unfinished fields. Only explicit Save applies
// parseSession's required title/goal, date and complete HTTPS URL rules.
export function parseDraftSession(raw: unknown): TrainingSession | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (!text(value.id, 80) || !value.id || !text(value.title, 120)
    || !text(value.dog, 80) || !text(value.date, 10) || !text(value.goal, 2000)
    || typeof value.completed !== "boolean" || !text(value.reflection, 3000)
    || !text(value.nextStep, 2000) || !text(value.videoUrl, 2000)) return null;
  const course = parseTrainingCourse(value.course);
  if (value.course !== null && !course) return null;
  return {
    id: value.id, title: value.title, dog: value.dog, date: value.date,
    goal: value.goal, completed: value.completed, reflection: value.reflection,
    nextStep: value.nextStep, videoUrl: value.videoUrl, course,
  };
}

export function parseDraftRecord(raw: unknown, owner: string): DraftRecord {
  const invalid = () => new Error("Ett lokalt utkast kunde inte läsas. Inget har skrivits över.");
  if (!raw || typeof raw !== "object") throw invalid();
  const value = raw as Record<string, unknown>;
  if (value.version !== 1 || value.owner !== owner || !text(value.sessionId, 80)
    || !value.sessionId || value.key !== draftKey(owner, value.sessionId)
    || !Number.isSafeInteger(value.revision) || (value.revision as number) < 1
    || typeof value.updatedAt !== "number" || !Number.isFinite(value.updatedAt)) throw invalid();
  let content: DraftContent | null = null;
  if (value.content !== null) {
    if (!value.content || typeof value.content !== "object") throw invalid();
    const rawContent = value.content as Record<string, unknown>;
    const session = parseDraftSession(rawContent.session);
    const base = rawContent.base === null ? null : parseSession(rawContent.base);
    if (!session || session.id !== value.sessionId
      || (rawContent.base !== null && (!base || base.id !== session.id))
      || !(rawContent.source === null || text(rawContent.source, 200))) throw invalid();
    content = { session, base, source: rawContent.source as string | null };
  }
  return {
    version: 1, key: value.key as string, owner, sessionId: value.sessionId,
    revision: value.revision as number, updatedAt: value.updatedAt, content,
  };
}

export interface DraftRepository {
  list(owner: string): Promise<DraftRecord[]>;
  read(owner: string, sessionId: string): Promise<DraftRecord | null>;
  write(owner: string, sessionId: string, revision: number, content: DraftContent | null,
    beforeWrite?: () => void): Promise<DraftRecord>;
}

const conflict = () => new Error(
  "Utkastet har ändrats eller avslutats i en annan flik. Din text finns kvar här. Exportera utkastet innan du laddar om."
);

export function createDraftRepository(): DraftRepository {
  let opening: Promise<IDBDatabase> | undefined;
  const database = () => {
    if (!opening) {
      opening = new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(TRAINING_DRAFT_DB, 1);
        request.onupgradeneeded = () => {
          const store = request.result.createObjectStore(TRAINING_DRAFT_STORE, { keyPath: "key" });
          store.createIndex("owner", "owner");
        };
        request.onsuccess = () => {
          request.result.onversionchange = () => { request.result.close(); opening = undefined; };
          resolve(request.result);
        };
        request.onerror = () => reject(new Error("Utkastlagringen kunde inte öppnas i den här webbläsaren."));
        request.onblocked = () => reject(new Error("Stäng andra AgilityManager-flikar och ladda om för att öppna utkasten."));
      }).catch((error: unknown) => { opening = undefined; throw error; });
    }
    return opening;
  };

  return {
    async list(owner) {
      const db = await database();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(TRAINING_DRAFT_STORE, "readonly");
        const request = transaction.objectStore(TRAINING_DRAFT_STORE).index("owner").getAll(owner);
        transaction.oncomplete = () => {
          try { resolve(request.result.map((record: unknown) => parseDraftRecord(record, owner))); }
          catch (error) { reject(error); }
        };
        transaction.onabort = () => reject(new Error("Dina lokala utkast kunde inte läsas. Inget har skrivits över."));
      });
    },
    async read(owner, sessionId) {
      const db = await database();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(TRAINING_DRAFT_STORE, "readonly");
        const request = transaction.objectStore(TRAINING_DRAFT_STORE).get(draftKey(owner, sessionId));
        transaction.oncomplete = () => {
          try { resolve(request.result === undefined ? null : parseDraftRecord(request.result, owner)); }
          catch (error) { reject(error); }
        };
        transaction.onabort = () => reject(new Error("Utkastet kunde inte läsas. Inget har skrivits över."));
      });
    },
    async write(owner, sessionId, revision, content, beforeWrite) {
      const db = await database();
      return new Promise((resolve, reject) => {
        // All tabs compare and advance the revision under the same IDB write lock.
        const transaction = db.transaction(TRAINING_DRAFT_STORE, "readwrite");
        const store = transaction.objectStore(TRAINING_DRAFT_STORE);
        const request = store.get(draftKey(owner, sessionId));
        let next: DraftRecord;
        let failure: unknown;
        request.onsuccess = () => {
          try {
            const current = request.result === undefined ? null : parseDraftRecord(request.result, owner);
            if ((current?.revision ?? 0) !== revision) throw conflict();
            next = parseDraftRecord({
              version: 1, owner, sessionId, key: draftKey(owner, sessionId),
              revision: revision + 1, updatedAt: Date.now(), content,
            }, owner);
            // Explicit history save runs only after the revision was checked.
            // It is synchronous; do not await network work inside a transaction.
            beforeWrite?.();
            store.put(next);
          } catch (error) { failure = error; transaction.abort(); }
        };
        transaction.oncomplete = () => resolve(next);
        transaction.onabort = () => reject(failure ?? new Error(
          "Utkastet kunde inte sparas i webbläsaren. Din text finns kvar här. Exportera den innan du lämnar sidan."
        ));
      });
    },
  };
}
