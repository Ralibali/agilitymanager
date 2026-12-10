import { readFile, writeFile, mkdir } from "node:fs/promises";
import { approvedPartners, affiliateLinkForPlacement } from "../src/lib/affiliatePolicy.mjs";

// The same checked product data feeds the visible page and its indexable HTML.
const data = JSON.parse(await readFile("src/content/dog-insurance.json", "utf8"));
const partners = JSON.parse(await readFile("src/content/affiliate-partners.json", "utf8"));
const template = await readFile("dist/index.html", "utf8");
const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const path = "/jamfor-hundforsakring";
const title = "Jämför hundförsäkring – villkor för aktiva hundar | AgilityManager";
const canonical = `https://agilitymanager.se${path}`;
const eligible = approvedPartners(partners).filter((partner) => partner.insuranceUrl);
const disclosure = eligible.length ? '<p><strong>Annonsinformation:</strong> Länkar märkta ”Annonslänk” kan ge AgilityManager ersättning om du tecknar försäkring. Ersättningen ändrar inte den alfabetiska ordningen.</p>' : "";
const cards = data.providers.map((provider) => {
  const partner = eligible.find((item) => item.id === provider.id);
  const href = partner ? affiliateLinkForPlacement(partner.insuranceUrl, "insurance-comparison") : provider.url;
  return `<article><h2>${esc(provider.name)}</h2><p>${esc(provider.product)}</p><p>Ta med till jämförelsen</p><dl>${data.comparisonQuestions.map(({ title, text }) => `<dt><strong>${esc(title)}</strong></dt><dd>${esc(text)}</dd>`).join("")}</dl>${partner ? '<p>Annonslänk</p>' : ""}<p><a href="${esc(href)}"${partner ? ' rel="sponsored noopener noreferrer"' : ""}>Se pris och villkor hos ${esc(provider.name)}</a></p><p><a href="${esc(provider.termsUrl)}">Läs ${esc(provider.name)}s information och villkor</a></p></article>`;
}).join("");
const body = `<main class="mx-auto max-w-5xl space-y-6 px-6 py-16"><a href="/">AgilityManager</a><h1>${esc(data.title)}</h1><p>${esc(data.description)}</p><p>Länkar och partnerstatus kontrollerade <time datetime="${data.checkedAt}">${data.checkedAt}</time>.</p><p>Ett urval av fyra aktörer, i alfabetisk ordning. Översikten är ingen rangordning och täcker inte hela marknaden. Du får ett personligt pris direkt hos respektive bolag.</p>${disclosure}${cards}<p>Svaren finns i respektive bolags aktuella förköpsinformation, villkor och ditt försäkringsbrev. Be bolaget bekräfta vad som gäller för din hund och den träning eller tävling du planerar.</p><h2>För dig som tränar och tävlar</h2>${data.checklist.map((item) => `<h3>${esc(item.title)}</h3><p>${esc(item.text)}</p>`).join("")}<h2>Så använder du översikten</h2><p>Urvalet består av Lassie, Petson, Svedea och Sveland. Vi kontrollerade länkarna och våra partnersamarbeten den ${data.checkedAt}. Använd frågorna ovan för att jämföra svar från bolagen. Vi jämför inte individuella premier, betygsätter inte bolagen och har inte testat skadehanteringen. Svedea visas med en vanlig länk även utan ett partnersamarbete.</p><ul>${data.providers.map((provider) => `<li><a href="${esc(provider.url)}">Källa: ${esc(provider.name)}</a></li>`).join("")}<li><a href="${esc(data.guideSource)}">Konsumenternas: premie och självrisk</a></li></ul><a href="/banor">Till banbiblioteket</a></main>`;
let html = template.replace(/<title>[\s\S]*?<\/title>/i, "").replace(/<meta\b[^>]*(?:name="(?:description|robots)"|property="og:(?:title|description|url|type)")[^>]*>/gi, "").replace(/<link\b[^>]*rel="canonical"[^>]*>/gi, "").replace(/<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, "");
html = html.replace("</head>", `<title>${esc(title)}</title><meta name="description" content="${esc(data.description)}"><meta name="robots" content="index,follow"><link rel="canonical" href="${canonical}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(data.description)}"><meta property="og:url" content="${canonical}"><meta property="og:type" content="website"></head>`).replace('<div id="root"></div>', `<div id="root">${body}</div>`);
await mkdir(`dist${path}`, { recursive: true });
await writeFile(`dist${path}/index.html`, html);
console.log("Prerendered dog insurance comparison with checked source data.");
