// ── Förrenderade tävlingssidor ─────────────────────────────────────────────
// Bygget skriver en HTML-fil per tävling, län och klubb med riktig titel,
// beskrivning och innehåll, så att sökmotorer ser sidan utan JavaScript.
// React ersätter innehållet i #root när appen startar.
import { calendarTraining } from "@/lib/calendarTraining";
import { buildClubDirectory, groupClubsByCounty } from "@/lib/clubs";
import { competitionRegistrationSource, dateRange, longDate, monthLabel, type UnifiedCompetition } from "@/lib/competitionData";
import {
  calendarSeo,
  clubSeo,
  clubsSeo,
  competitionSeo,
  countySeo,
  type PageSeo,
} from "@/lib/competitionSeo";
import { slugify } from "@/lib/competitionSlug";
import { formatCompetitionFetch } from "@/lib/competitionFreshness";
import { SITE_ORIGIN } from "@/lib/firstByteSeo";
import { COUNTIES, countySlug } from "@/lib/swedishCounties";

export interface PrerenderedPage extends PageSeo {
  body: string;
  jsonLd?: Record<string, unknown>;
}

export function esc(value: unknown): string {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

const MAIN = '<main class="mx-auto max-w-5xl space-y-6 px-6 py-16">';
const HOME = '<a href="/">AgilityManager</a>';

function compItem(c: UnifiedCompetition): string {
  const meta = [c.dateStart ? longDate(c.dateStart) : null, c.location, c.club].filter(Boolean).map(esc).join(" · ");
  return `<li><a href="${esc(c.path)}">${esc(c.name)}</a> — ${meta}</li>`;
}

function listByMonth(comps: UnifiedCompetition[]): string {
  const byMonth = new Map<string, UnifiedCompetition[]>();
  for (const c of comps) {
    const key = monthLabel(c.dateStart);
    byMonth.set(key, [...(byMonth.get(key) ?? []), c]);
  }
  return [...byMonth.entries()]
    .map(([month, list]) => `<h2>${esc(month)}</h2><ul>${list.map(compItem).join("")}</ul>`)
    .join("");
}

function itemList(name: string, comps: UnifiedCompetition[]): Record<string, unknown> | undefined {
  if (comps.length === 0) return undefined;
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: comps.slice(0, 25).map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      url: `${SITE_ORIGIN}${c.path}`,
    })),
  };
}

const countyLinks = (exceptSlug?: string) =>
  `<ul>${COUNTIES.filter((c) => c.slug !== exceptSlug)
    .map((c) => `<li><a href="/tavlingar/lan/${c.slug}">Tävlingar i ${esc(c.name)} län</a></li>`)
    .join("")}</ul>`;

export function calendarTrainingHtml(): string {
  const { example, storage, href, label } = calendarTraining;
  return `<p>${esc(example)}</p><p>${esc(storage)} <a href="${esc(href)}">${esc(label)}</a></p>`;
}

function calendarPage(comps: UnifiedCompetition[], now: Date): PrerenderedPage {
  return {
    ...calendarSeo(now, comps),
    body: `${MAIN}${HOME}<h1>Hitta er nästa start.</h1><p>Agility och hoopers över hela landet — med anmälningsstatus, klasser, domare och plats. Uppdateras automatiskt från arrangörernas källor.</p><p><a href="/klubbar">Alla klubbar som arrangerar tävlingar</a></p>${listByMonth(comps)}<h2>Tävlingar per län</h2>${countyLinks()}${calendarTrainingHtml()}</main>`,
  };
}

function countyPages(comps: UnifiedCompetition[], now: Date): PrerenderedPage[] {
  return COUNTIES.map((county) => {
    const list = comps.filter((c) => countySlug(c.county) === county.slug);
    const seo = countySeo(county, now, list);
    const label = `${county.name} län`;
    return {
      ...seo,
      jsonLd: itemList(seo.title, list),
      body: `${MAIN}${HOME}<h1>Agility &amp; hoopers i ${esc(county.name)}.</h1><p>Alla kommande agility- och hooperstävlingar i ${esc(label)} — med datum, klasser, domare och sista anmälningsdag.</p>${
        list.length ? listByMonth(list) : `<p>Inga kommande tävlingar i ${esc(label)} just nu.</p>`
      }<p><a href="/tavlingar">Alla tävlingar i Sverige</a></p><h2>Tävlingar i andra län</h2>${countyLinks(county.slug)}</main>`,
    };
  });
}

function clubPages(comps: UnifiedCompetition[]): PrerenderedPage[] {
  return buildClubDirectory(comps).map((club) => {
    const list = comps.filter((c) => slugify(c.club) === club.slug);
    const seo = clubSeo(club.slug, list);
    const county = club.county
      ? `<p><a href="/tavlingar/lan/${countySlug(club.county)}">Alla tävlingar i ${esc(club.county)} län</a></p>`
      : "";
    return {
      ...seo,
      jsonLd: itemList(seo.title, list),
      body: `${MAIN}${HOME}<h1>${esc(seo.heading)}</h1><p>${esc(seo.description)}</p><p>Tävlar i: ${esc(club.locations.join(", ") || "okänd ort")}.</p>${listByMonth(list)}<p><a href="/traning">Planera ett träningspass</a></p>${county}<p><a href="/klubbar">Alla klubbar</a></p></main>`,
    };
  });
}

function clubsDirectoryPage(comps: UnifiedCompetition[]): PrerenderedPage {
  const groups = groupClubsByCounty(buildClubDirectory(comps));
  return {
    ...clubsSeo(),
    body: `${MAIN}${HOME}<h1>Hitta klubbarna.</h1><p>Alla klubbar som arrangerar agility- och hooperstävlingar just nu, län för län.</p>${groups
      .map(
        ([county, clubs]) =>
          `<h2>${esc(county ? `${county} län` : "Okänt län")}</h2><ul>${clubs
            .map(
              (c) =>
                `<li><a href="/tavlingar/klubb/${c.slug}">${esc(c.name)}</a> — ${c.upcoming} ${
                  c.upcoming === 1 ? "tävling" : "tävlingar"
                }${c.locations.length ? `, ${esc(c.locations.slice(0, 3).join(", "))}` : ""}</li>`,
            )
            .join("")}</ul>`,
      )
      .join("")}</main>`,
  };
}

function competitionPage(c: UnifiedCompetition, now: Date): PrerenderedPage {
  const seo = competitionSeo(c);
  const facts: [string, string][] = [
    ["Arrangör", c.club || "Ej angiven"],
    ["Plats", [c.location, c.county].filter(Boolean).join(" · ") || "Ej angiven"],
    ["Datum", dateRange(c.dateStart, c.dateEnd)],
    ["Sista anmälningsdag", c.registrationCloses ? longDate(c.registrationCloses) : "Ej angiven"],
    ["Klasser", c.classes.join(", ") || "Ej angivna"],
    ["Domare", c.judges.join(", ") || "Ej publicerad"],
    ["Sport", c.sport === "agility" ? "Agility" : "Hoopers"],
  ];
  const lastFetch = formatCompetitionFetch(c.fetchedAt, now.getTime());
  facts.push(["Senast hämtat", lastFetch ?? "Tidpunkt saknas"]);
  const clubSlug = slugify(c.club);
  const source = competitionRegistrationSource(c);
  if (source === "cancelled") facts.push(["Status", "Tävlingen är inställd"]);
  const links = [
    c.sourceUrl ? `<a href="${esc(c.sourceUrl)}" rel="noopener">${c.sport === "agility" ? "Visa i Agida" : "Visa hos arrangören"}</a>` : "",
    clubSlug ? `<a href="/tavlingar/klubb/${clubSlug}">Alla tävlingar från ${esc(c.club)}</a>` : "",
    c.county ? `<a href="/tavlingar/lan/${countySlug(c.county)}">Tävlingar i ${esc(c.county)} län</a>` : "",
    '<a href="/tavlingar">Tävlingskalendern</a>',
  ].filter(Boolean);
  return {
    ...seo,
    body: `${MAIN}${HOME}<h1>${esc(c.name)}</h1><p>${esc(seo.description)}</p><dl>${facts
      .map(([k, v]) => `<dt><strong>${k}</strong></dt><dd>${esc(v)}</dd>`)
      .join("")}</dl><ul>${links.map((l) => `<li>${l}</li>`).join("")}</ul></main>`,
  };
}

/** Alla förrenderade tävlingssidor. Tävlingar med ovanliga tecken i adressen hoppas över. */
export function buildCompetitionPages(comps: UnifiedCompetition[], now = new Date()): PrerenderedPage[] {
  const safe = comps.filter((c) => /^\/[a-z0-9/_-]+$/i.test(c.path));
  return [
    calendarPage(comps, now),
    clubsDirectoryPage(comps),
    ...countyPages(comps, now),
    ...clubPages(comps),
    ...safe.map((c) => competitionPage(c, now)),
  ];
}

/** Byter ut sidans huvudtaggar och lägger innehållet i #root. */
export function renderPage(template: string, page: PrerenderedPage): string {
  const canonical = `${SITE_ORIGIN}${page.canonicalPath}`;
  const jsonLd = page.jsonLd
    ? `<script type="application/ld+json">${JSON.stringify(page.jsonLd).replace(/</g, "\\u003c")}</script>`
    : "";
  const head = `<title>${esc(page.title)}</title><meta name="description" content="${esc(page.description)}"><meta name="robots" content="index,follow"><link rel="canonical" href="${esc(canonical)}"><meta property="og:title" content="${esc(page.title)}"><meta property="og:description" content="${esc(page.description)}"><meta property="og:url" content="${esc(canonical)}"><meta property="og:type" content="website">${jsonLd}`;
  return template
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<meta\b[^>]*(?:name="(?:description|robots)"|property="og:(?:title|description|url|type)")[^>]*>/gi, "")
    .replace(/<link\b[^>]*rel="canonical"[^>]*>/gi, "")
    .replace(/<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace("</head>", `${head}</head>`)
    .replace('<div id="root"></div>', `<div id="root">${page.body}</div>`);
}

/** Sitemap-poster för sidor som inte redan finns i den statiska sitemapen. */
export function sitemapUrls(pages: PrerenderedPage[], existing: string): string {
  return pages
    .map((p) => `${SITE_ORIGIN}${p.canonicalPath}`)
    .filter((url) => !existing.includes(`<loc>${url}</loc>`))
    .map((url) => `  <url>\n    <loc>${url}</loc>\n    <changefreq>weekly</changefreq>\n  </url>`)
    .join("\n");
}
