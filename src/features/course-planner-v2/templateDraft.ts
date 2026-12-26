import { saveDraftToStorage } from "./draftStorage";
import { getLocalCourse } from "./localCourses";

// En ny öppning från biblioteket börjar på originalet. Bara omladdning
// eller Tillbaka till samma historikpost ska återuppta redigeringen.
// Lägg varken banans innehåll eller profilens id i URL eller historik.
function storageKey(template: string, create: boolean, owner?: string | null): string | null {
  const state = window.history.state;
  let id = state?.amTemplateVisit;
  if (typeof id !== "string" || !/^[a-zA-Z0-9-]{1,64}$/.test(id)) {
    if (!create) return null;
    id = crypto.randomUUID();
    window.history.replaceState({ ...state, amTemplateVisit: id }, "");
  }
  const key = `am-template-draft:${template}:${id}`;
  if (!owner) return key;
  // Separata utkast vid profilbyte i samma flik. En slumpad nyckel håller
  // profiluppgifter borta från utkast, URL, lagringsnycklar och historik.
  const scopesKey = "am-template-profile-scopes";
  const scopes = new Map<string, string>(JSON.parse(sessionStorage.getItem(scopesKey) ?? "[]"));
  let scope = scopes.get(owner);
  if (!scope) {
    if (!create) return null;
    scope = crypto.randomUUID();
    scopes.set(owner, scope);
    sessionStorage.setItem(scopesKey, JSON.stringify([...scopes]));
  }
  return `${key}:${scope}`;
}

export function readTemplateDraft(template: string, owner?: string | null): string | null {
  try {
    const key = storageKey(template, false, owner);
    return key ? sessionStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

// Bara en befintlig lokal bana kan återkopplas till besökets utkast.
// Id:t är metadata i fliken och följer inte med banan vid export eller delning.
export function readTemplateLocalCourse(raw: string) {
  try {
    const id = JSON.parse(raw)?.localCourseId;
    return typeof id === "string" && /^local-[a-z0-9]+-[a-z0-9]+$/.test(id) ? getLocalCourse(id) : null;
  } catch {
    return null;
  }
}

export function saveTemplateDraft(template: string, draft: object, localCourseId?: string | null, owner?: string | null) {
  // Skriv utkast och koppling i samma anrop så att de inte går isär vid kvotfel.
  const value = localCourseId ? { ...draft, localCourseId } : draft;
  return saveDraftToStorage(template, value, {
    setItem(key, text) {
      // Även fel när historik eller fliklagring blockeras går till
      // planerarens vanliga felmeddelande, nytt försök och JSON-export.
      const id = storageKey(key, true, owner);
      if (!id) throw new Error("Saknar lagringsnyckel");
      sessionStorage.setItem(id, text);
    },
  });
}
