import { AGIDA_URL, SHOK_URL, parseAgida, parseShok, CompetitionSourceError } from "./competition-parsers.ts";

export type CompetitionSource = "agility" | "hoopers";
export const SOURCE_URLS = { agility: AGIDA_URL, hoopers: SHOK_URL } as const;
const MAX_HTML_BYTES = 2_000_000;

async function readHtml(response: Response): Promise<string> {
  if (!response.ok) throw new CompetitionSourceError(`Källan svarade med HTTP ${response.status}.`);
  if (Number(response.headers.get("content-length")) > MAX_HTML_BYTES) throw new CompetitionSourceError("Källsvaret är för stort.");
  const html = await response.text();
  if (html.length > MAX_HTML_BYTES) throw new CompetitionSourceError("Källsvaret är för stort.");
  return html;
}

/** Fixed source URLs prevent callers from turning the importer into a URL proxy. */
export async function fetchCompetitionSnapshot(
  source: CompetitionSource,
  options: { fetcher?: typeof fetch; firecrawlKey?: string } = {},
) {
  const fetcher = options.fetcher ?? fetch;
  const parse = source === "agility" ? parseAgida : parseShok;
  let directError: unknown;
  try {
    const response = await fetcher(SOURCE_URLS[source], {
      headers: { "User-Agent": "AgilityManager/2.0 (+https://agilitymanager.se)", Accept: "text/html" },
      signal: AbortSignal.timeout(25_000), redirect: "error",
    });
    return { entries: parse(await readHtml(response)), transport: "direct" as const };
  } catch (error) {
    directError = error;
  }
  if (!options.firecrawlKey) {
    throw new CompetitionSourceError(directError instanceof CompetitionSourceError
      ? directError.message : "Tävlingskällan kunde inte nås. Firecrawl-reserv saknar konfiguration.");
  }
  // V2 rawHtml preserves card boundaries, dates and status. Markdown fragments
  // from invitations must never be treated as separate competitions.
  const response = await fetcher("https://api.firecrawl.dev/v2/scrape", {
    method: "POST",
    headers: { Authorization: `Bearer ${options.firecrawlKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ url: SOURCE_URLS[source], formats: ["rawHtml"], onlyMainContent: false, maxAge: 0, timeout: 40_000 }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!response.ok) {
    const reason = response.status === 401 ? "API-nyckeln behöver kontrolleras"
      : response.status === 402 ? "krediterna behöver kontrolleras"
      : response.status === 429 ? "anropsgränsen har nåtts" : "reservhämtningen misslyckades";
    throw new CompetitionSourceError(`Firecrawl HTTP ${response.status}: ${reason}. Ingen delimport görs.`);
  }
  const result = await response.json() as { success?: boolean; data?: { rawHtml?: string } };
  if (result.success !== true || typeof result.data?.rawHtml !== "string" || result.data.rawHtml.length > MAX_HTML_BYTES) {
    throw new CompetitionSourceError("Firecrawl returnerade inte ett giltigt HTML-svar. Ingen delimport görs.");
  }
  return { entries: parse(result.data.rawHtml), transport: "firecrawl" as const };
}
