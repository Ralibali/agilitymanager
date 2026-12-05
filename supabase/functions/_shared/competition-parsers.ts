export const AGIDA_URL = "https://agilitydata.se/taevlingar/";
export const SHOK_URL = "https://shoktavling.se/?page=kalender";

export type AgilityImport = {
  id: string;
  part_key: string;
  competition_name: string;
  club_name: string;
  location: string;
  indoor_outdoor: string;
  date_start: string;
  date_end: string;
  last_registration_date: string | null;
  classes_agility: string[];
  classes_hopp: string[];
  classes_other: string[];
  judges: string[];
  status: string;
  status_code: string;
  source_url: string;
  raw_lopp: string;
  sport: "agility";
};

export type HoopersImport = {
  competition_id: string;
  competition_name: string;
  date: string;
  location: string;
  county: string;
  club_name: string;
  organizer: string;
  type: string;
  classes: string[];
  lopp_per_class: Record<string, number>;
  price_per_lopp: string;
  registration_opens: string | null;
  registration_closes: string | null;
  registration_status: string;
  contact_person: string;
  contact_email: string;
  judge: string;
  source_url: string;
};

export class CompetitionSourceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CompetitionSourceError";
  }
}

const entities: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  aring: "å", Aring: "Å", auml: "ä", Auml: "Ä", ouml: "ö", Ouml: "Ö",
  eacute: "é", Eacute: "É", uuml: "ü", Uuml: "Ü", aelig: "æ", AElig: "Æ",
  oslash: "ø", Oslash: "Ø", ndash: "–", mdash: "—", minus: "−",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", bull: "•", hellip: "…",
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (original, entity: string) => {
    if (!entity.startsWith("#")) return entities[entity] ?? original;
    const number = entity[1].toLowerCase() === "x"
      ? Number.parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : "";
  });
}

// Match a complete tag, including quoted attributes containing <br> or >.
// Tooltips on Agida contain HTML. Stripping tags with <[^>]*> corrupts names.
const htmlTag = /<(?:(?:"[^"]*"|'[^']*')|[^'">])*>/g;

export function sourceText(html: string): string {
  const withoutTags = html
    .replace(/<!--[^]*?-->/g, "")
    .replace(/<(script|style)\b[^>]*>[^]*?<\/\1\s*>/gi, "")
    .replace(htmlTag, tag => /^<\/?(?:br|p|div|li|h[1-6])\b/i.test(tag) ? "\n" : "");
  return decodeEntities(withoutTags).replace(/[\t\r \u00a0]+/g, " ")
    .split("\n").map(line => line.trim()).filter(Boolean).join("\n");
}

function text(html: string): string {
  return sourceText(html).replace(/\s+/g, " ").trim();
}

function innerByClass(html: string, className: string): string {
  const tags = /<\/?div\b(?:(?:"[^"]*"|'[^']*')|[^'">])*>/gi;
  let start = -1;
  let depth = 0;
  for (const match of html.matchAll(tags)) {
    const tag = match[0];
    const closing = /^<\//.test(tag);
    if (start < 0) {
      const classes = tag.match(/\bclass\s*=\s*["']([^"']*)["']/i)?.[1].split(/\s+/) ?? [];
      if (!closing && classes.includes(className)) {
        start = match.index! + tag.length;
        depth = 1;
      }
    } else {
      depth += closing ? -1 : 1;
      if (depth === 0) return html.slice(start, match.index);
    }
  }
  return "";
}

function date(value: string | undefined, field: string, required = false): string | null {
  if (!value) {
    if (required) throw new CompetitionSourceError(`Källan saknar ${field}.`);
    return null;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(parsed.valueOf())
    || parsed.toISOString().slice(0, 10) !== value) {
    throw new CompetitionSourceError(`Källan har ett ogiltigt ${field}.`);
  }
  return value;
}

function unique(values: string[]): string[] {
  return values.filter((value, i) => value && values.findIndex(other => other.toLocaleLowerCase("sv") === value.toLocaleLowerCase("sv")) === i);
}

function parseClasses(raw: string): Pick<AgilityImport, "classes_agility" | "classes_hopp" | "classes_other"> {
  const classes = (prefix: string) => unique([...raw.matchAll(new RegExp(`${prefix}([123]+)`, "gi"))]
    .flatMap(match => [...match[1]].map(digit => `${prefix}${digit}`)));
  return {
    classes_agility: classes("Ag"), classes_hopp: classes("Ho"),
    classes_other: [/(?:Ag|Ho)Lag/i.test(raw) ? "Lag" : "", /InOff/i.test(raw) ? "InOff" : "",
      /(?:0[- ]klass|Nollklass)/i.test(raw) ? "0-klass" : ""].filter(Boolean),
  };
}

function requireCompleteDocument(html: string): void {
  if (!/<html\b/i.test(html) || !/<body\b/i.test(html) || !/<\/body\s*>[^]*?<\/html\s*>/i.test(html)) {
    throw new CompetitionSourceError("Källans HTML-dokument är ofullständigt. Ingen delimport görs.");
  }
}

/** Fail closed if the source changed or returned only part of its calendar. */
export function parseAgida(html: string): AgilityImport[] {
  requireCompleteDocument(html);
  const expected = sourceText(html).match(/Antal:\s*(\d+)/)?.[1];
  if (!expected || Number(expected) === 0) throw new CompetitionSourceError("Agida saknar en verifierbar tävlingslista.");
  const rows = [...html.matchAll(/<tr\b[^>]*>([^]*?)<\/tr\s*>/gi)];
  const parsed: AgilityImport[] = [];
  for (const row of rows) {
    const nav = row[1].match(/\bid\s*=\s*["']navigation,(\d+),(\d+)["']/i);
    if (!nav || nav[1] === "0") continue;
    const cells = [...row[1].matchAll(/<td\b[^>]*>([^]*?)<\/td\s*>/gi)].map(match => match[1]);
    if (cells.length < 12 || text(cells[9]) !== nav[1] || text(cells[10]) !== nav[2]) {
      throw new CompetitionSourceError("Agidas tabellstruktur har ändrats.");
    }
    const dates = text(cells[1]).match(/\d{4}-\d{2}-\d{2}/g) ?? [];
    const dateStart = date(dates[0], "tävlingsdatum", true)!;
    const dateEnd = date(dates[1] || dates[0], "slutdatum", true)!;
    if (dateEnd < dateStart) throw new CompetitionSourceError("Agidas datumintervall är ogiltigt.");
    const names = sourceText(cells[2]).split("\n");
    const locations = sourceText(cells[3]).split("\n");
    if (!names[0] || !locations[0]) throw new CompetitionSourceError("Agida saknar klubb eller tävlingsort.");
    const raw = text(cells[4]);
    parsed.push({
      id: nav[1], part_key: nav[2], club_name: names[0],
      competition_name: names.slice(1).join(" ") || names[0],
      location: locations[0], indoor_outdoor: locations.slice(1).join(" "),
      date_start: dateStart, date_end: dateEnd, ...parseClasses(raw),
      judges: unique(sourceText(cells[5]).split(/[,;\n]+/).map(name => name.trim())),
      last_registration_date: date(text(cells[7]).match(/\d{4}-\d{2}-\d{2}/)?.[0], "anmälningsdatum"),
      status: text(cells[8].match(/<span\b[^>]*>([^]*?)<\/span>/i)?.[1] ?? cells[8]),
      status_code: text(cells[11]), source_url: AGIDA_URL, raw_lopp: raw, sport: "agility",
    });
  }
  if (parsed.length !== Number(expected)) {
    throw new CompetitionSourceError(`Agida anger ${expected} tävlingar men ${parsed.length} kunde läsas. Ingen delimport görs.`);
  }
  const byId = new Map<string, AgilityImport>();
  for (const entry of parsed) {
    const existing = byId.get(entry.id);
    if (!existing) { byId.set(entry.id, entry); continue; }
    existing.date_start = [existing.date_start, entry.date_start].sort()[0];
    existing.date_end = [existing.date_end, entry.date_end].sort().at(-1)!;
    existing.classes_agility = unique([...existing.classes_agility, ...entry.classes_agility]);
    existing.classes_hopp = unique([...existing.classes_hopp, ...entry.classes_hopp]);
    existing.classes_other = unique([...existing.classes_other, ...entry.classes_other]);
    existing.judges = unique([...existing.judges, ...entry.judges]);
    if (existing.status_code !== entry.status_code) {
      existing.status = "Se anmälningsstatus för respektive tävlingsdag hos Agida";
      existing.status_code = "";
    }
  }
  return [...byId.values()];
}

export function identityText(value: string | null | undefined): string {
  return (value ?? "").normalize("NFC").toLocaleLowerCase("sv").replace(/[^\p{L}\p{N}]+/gu, "");
}

export function stableHoopersId(entry: Pick<HoopersImport, "date" | "location" | "competition_name" | "organizer" | "type" | "classes">): string {
  const identity = [...[entry.location, entry.competition_name, entry.organizer, entry.type].map(identityText),
    [...entry.classes].map(identityText).sort().join(",")].join("|");
  // Two independent 32-bit hashes keep the ID stable without a runtime dependency.
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (const character of identity) {
    a = Math.imul(a ^ character.codePointAt(0)!, 0x01000193) >>> 0;
    b = Math.imul(b ^ character.codePointAt(0)!, 0x85ebca6b) >>> 0;
  }
  return `hoopers_${entry.date}_${identityText(entry.location).slice(0, 48)}_${a.toString(16).padStart(8, "0")}${b.toString(16).padStart(8, "0")}`;
}

/** Read actual calendar cards, never words inside an invitation or a script. */
export function parseShok(html: string): HoopersImport[] {
  requireCompleteDocument(html);
  const calendar = innerByClass(html, "tavlingar");
  if (!calendar || !/Listar\s+alla tävlingar i alla klasser/i.test(text(html))) {
    throw new CompetitionSourceError("SHoK returnerade inte den fullständiga kalendern.");
  }
  const starts = [...calendar.matchAll(/<li\b[^>]*\bclass\s*=\s*["'][^"']*\banmalanli\b[^"']*["'][^>]*>/gi)];
  if (starts.length === 0) throw new CompetitionSourceError("SHoK saknar en verifierbar tävlingslista.");
  const entries = starts.map((start, index): HoopersImport => {
    const block = calendar.slice(start.index, starts[index + 1]?.index ?? calendar.length);
    const header = [...block.matchAll(/<h4\b[^>]*>([^]*?)<\/h4\s*>/gi)]
      .map(match => match[1]).find(value => /^(?:Officiell|Inoffici?ell) tävling/i.test(text(value))) ?? "";
    const headline = text(header);
    const type = /^Officiell tävling/i.test(headline) ? "Officiell"
      : /^Inoffici?ell tävling/i.test(headline) ? "Inofficiell" : "";
    if (!type) throw new CompetitionSourceError("SHoK har en okänd kortstruktur.");
    const locationLines = sourceText(innerByClass(block, "arr_info")).split("\n");
    const locationMatch = locationLines[0]?.match(/^(.+),\s*([^,]+län)\s*$/i);
    if (!locationMatch) throw new CompetitionSourceError("SHoK saknar tävlingsort eller län.");
    const location = locationMatch[1].trim();
    const info = sourceText(innerByClass(block, "anmalanInfo"));
    const details = sourceText(innerByClass(block, "moreDetails"));
    const field = (value: string, label: string) => value.match(new RegExp(`${label}:\\s*([^\\n]+)`, "i"))?.[1].trim() ?? "";
    const organizer = field(locationLines.join("\n"), "Anordnare") || field(locationLines.join("\n"), "Arrangör");
    const club = field(locationLines.join("\n"), "Arrangerande klubb");
    const competitionName = text(header.match(/<em\b[^>]*>([^]*?)<\/em>/i)?.[1] ?? "") || `Hooperstävling ${location}`;
    const classes: string[] = [];
    const runs: Record<string, number> = {};
    for (const match of sourceText(innerByClass(block, "tavlingLopp")).matchAll(/(Startklass|Klass\s*[123]):\s*(\d+)\s*lopp/gi)) {
      const name = /start/i.test(match[1]) ? "Startklass" : `Klass ${match[1].match(/[123]/)![0]}`;
      classes.push(name); runs[name] = Number(match[2]);
    }
    const button = sourceText(innerByClass(block, "anmalanKnapp"));
    let status = "";
    if (/inställd/i.test(button)) status = "Inställd";
    else if (/anmälan stängd/i.test(button)) status = "Stängd";
    else if (/ännu inte öppen|inte öppen/i.test(button)) status = "Ännu inte öppen för anmälan";
    else if (/ansökt/i.test(button)) status = "Ansökt";
    else if (/till anmälan|anmäl dig|anmälan (?:är )?öppen/i.test(button)) status = "Öppen";
    const entry: HoopersImport = {
      competition_id: "", competition_name: competitionName,
      date: date(info.match(/Datum:\s*(\d{4}-\d{2}-\d{2})/i)?.[1], "tävlingsdatum", true)!,
      location, county: locationMatch[2].trim(), club_name: club, organizer: organizer || club,
      type, classes: unique(classes), lopp_per_class: runs, price_per_lopp: field(info, "Pris/lopp"),
      registration_opens: date(info.match(/Anmälan öppnar:\s*(\d{4}-\d{2}-\d{2})/i)?.[1], "öppningsdatum"),
      registration_closes: date(info.match(/Anmälan är förlängd t\.o\.m\.\s*(\d{4}-\d{2}-\d{2})/i)?.[1]
        ?? info.match(/Anmälan stänger:\s*(\d{4}-\d{2}-\d{2})/i)?.[1], "sista anmälningsdag"),
      registration_status: status,
      contact_person: field(details, "Kontaktperson"), contact_email: field(details, "Kontaktmail"),
      judge: field(details, "Domare"), source_url: SHOK_URL,
    };
    entry.competition_id = stableHoopersId(entry);
    return entry;
  });
  if (new Set(entries.map(entry => entry.competition_id)).size !== entries.length) {
    throw new CompetitionSourceError("SHoK innehåller tävlingar som inte kan särskiljas säkert.");
  }
  return entries;
}
