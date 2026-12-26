import { afterEach, describe, expect, it, vi } from "vitest";
import { readTemplateDraft, readTemplateLocalCourse, saveTemplateDraft } from "./templateDraft";

function setup() {
  const values = new Map<string, string>();
  const history = {
    state: { idx: 4, usr: { from: "banor" } },
    replaceState(state: { idx: number; usr: { from: string } }) { this.state = state; },
  };
  vi.stubGlobal("window", { history });
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
  return { values, history };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe("egen kopia av en biblioteksmall", () => {
  const draft = { name: "Min kopia", obstacles: [{ type: "jump", x: 7.25, y: 33 }] };

  it("öppnar originalet utan att skriva och lagrar inga bandata i historiken", () => {
    const { values, history } = setup();
    expect(readTemplateDraft("hopp")).toBeNull();
    expect(values.size).toBe(0);
    expect(saveTemplateDraft("hopp", draft)).toEqual({ ok: true });
    expect(history.state).toMatchObject({ idx: 4, usr: { from: "banor" } });
    expect(JSON.stringify(history.state)).not.toContain(draft.name);
    expect(readTemplateDraft("hopp")).toBe(JSON.stringify(draft));
    expect(readTemplateDraft("annan")).toBeNull();
  });

  it("skiljer två besök på samma mall och ersätter bara utkastet för aktuellt besök", () => {
    const { history, values } = setup();
    saveTemplateDraft("hopp", draft);
    const first = history.state;
    history.state = { idx: 8, usr: { from: "banor" } };
    expect(readTemplateDraft("hopp")).toBeNull();
    saveTemplateDraft("hopp", { name: "Ny" });
    saveTemplateDraft("hopp", { name: "Nyare" });
    expect(values.size).toBe(2);
    expect(readTemplateDraft("hopp")).toBe(JSON.stringify({ name: "Nyare" }));
    history.state = first;
    expect(readTemplateDraft("hopp")).toBe(JSON.stringify(draft));
  });

  it("rapporterar blockerad historik och full fliklagring utan att ersätta det sparade", () => {
    const { history, values } = setup();
    vi.spyOn(history, "replaceState").mockImplementationOnce(() => { throw new DOMException("Blockerad", "SecurityError"); });
    expect(saveTemplateDraft("hopp", draft)).toMatchObject({ ok: false, reason: "blocked" });
    expect(values.size).toBe(0);
    saveTemplateDraft("hopp", draft);
    vi.spyOn(sessionStorage, "setItem").mockImplementationOnce(() => { throw new DOMException("Full", "QuotaExceededError"); });
    expect(saveTemplateDraft("hopp", {})).toMatchObject({ ok: false, reason: "quota" });
    expect(readTemplateDraft("hopp")).toBe(JSON.stringify(draft));
  });

  it("återkopplar bara en befintlig lokal bana och lägger aldrig id:t i historiken", () => {
    const { history } = setup();
    const id = "local-abc-123";
    const courses = [{ id, data: draft }, { id: "profil-id", data: draft }];
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(courses) });
    saveTemplateDraft("hopp", draft, id);
    const raw = readTemplateDraft("hopp")!;
    expect(readTemplateLocalCourse(raw)?.id).toBe(id);
    expect(JSON.stringify(history.state)).not.toContain(id);
    expect(readTemplateLocalCourse(JSON.stringify({ ...draft, localCourseId: "profil-id" }))).toBeNull();
    courses.shift();
    expect(readTemplateLocalCourse(raw)).toBeNull();
    saveTemplateDraft("hopp", draft);
    expect(readTemplateDraft("hopp")).toBe(JSON.stringify(draft));
  });

  it("håller två profiler och gästen åtskilda under samma besök", () => {
    const { values, history } = setup();
    saveTemplateDraft("hopp", draft, null, "profil-ett");
    expect(readTemplateDraft("hopp", "profil-två")).toBeNull();
    expect(readTemplateDraft("hopp")).toBeNull();
    saveTemplateDraft("hopp", { name: "Nästa kopia" }, null, "profil-två");
    expect(readTemplateDraft("hopp", "profil-ett")).toBe(JSON.stringify(draft));
    expect(readTemplateDraft("hopp", "profil-två")).toBe(JSON.stringify({ name: "Nästa kopia" }));
    expect(JSON.stringify([history.state, ...values.keys()])).not.toContain("profil-ett");
    expect(readTemplateDraft("hopp")).toBeNull();
  });
});
