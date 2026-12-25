import { saveDraftToStorage } from "./draftStorage";

// En ny öppning från biblioteket börjar på originalet. Bara omladdning
// eller Tillbaka till samma historikpost ska återuppta redigeringen.
// Lägg varken banans innehåll eller profilens id i URL eller historik.
function storageKey(template: string, create: boolean): string | null {
  const state = window.history.state;
  let id = state?.amTemplateVisit;
  if (typeof id !== "string" || !/^[a-zA-Z0-9-]{1,64}$/.test(id)) {
    if (!create) return null;
    id = crypto.randomUUID();
    window.history.replaceState({ ...state, amTemplateVisit: id }, "");
  }
  return `am-template-draft:${template}:${id}`;
}

export function readTemplateDraft(template: string): string | null {
  try {
    const key = storageKey(template, false);
    return key ? sessionStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

export function saveTemplateDraft(template: string, draft: unknown) {
  return saveDraftToStorage(template, draft, {
    setItem(key, text) {
      // Även fel när historik eller fliklagring blockeras går till
      // planerarens vanliga felmeddelande, nytt försök och JSON-export.
      const id = storageKey(key, true);
      if (!id) throw new Error("Saknar lagringsnyckel");
      sessionStorage.setItem(id, text);
    },
  });
}
