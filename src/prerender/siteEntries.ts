import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { renderPage, type PrerenderedPage } from "./competitionPages";
import { PRIVATE_ENTRY_PATHS } from "@/lib/routes";
import { canonicalUrl } from "@/lib/firstByteSeo";
import { renderEntryNavigation } from "./homePage";

// Värden återanvänder index.html även på okända adresser och nya tävlingar.
// Bara gemensamma länkar får finnas i HTML. Lägg till startsidans metadata
// först när sökvägen är känd, även om React-paketet inte kan laddas.
function publicEntry(app: string, title: string): string {
  const script = `<script>
    if (location.pathname === "/") {
      document.title = ${JSON.stringify(title).replace(/</g, "\\u003c")};
      const link = document.createElement("link");
      link.rel = "canonical";
      link.href = "${canonicalUrl("/")}";
      document.head.append(link);
    } else {
      document.getElementById("entry-nav")?.remove();
    }
  </script>`;
  return app.replace('<div id="root"></div>', () => `<div id="root">${renderEntryNavigation()}</div>${script}`);
}

async function writeRoute(dist: string, route: string, html: string) {
  const directory = join(dist, route);
  await mkdir(directory, { recursive: true });
  await Promise.all([
    writeFile(join(directory, 'index.html'), html),
    writeFile(join(dist, `${route}.html`), html),
  ]);
}

/** Keep a neutral default document for hosts that reuse it for every SPA route. */
export async function writePublicEntries(dist: string, template: string, page: PrerenderedPage): Promise<void> {
  if (!template.includes('<div id="root"></div>')) {
    throw new Error("The SPA entry must be an empty Vite shell before prerendering");
  }
  const home = renderPage(template, page);
  if ((home.match(/<h1(?:\s|>)/g) ?? []).length !== 1 ||
      !home.includes('href="https://agilitymanager.se/"')) {
    throw new Error("The public homepage needs one H1 and its own canonical URL");
  }
  // App and training entries must not inherit the public homepage's identity.
  const app = template
    .replace(/<title>[\s\S]*?<\/title>/i, '<title>AgilityManager</title>')
    .replace(/<meta\b[^>]*(?:name="(?:description|robots)"|property="og:(?:title|description|url)")[^>]*>/gi, '')
    .replace(/<link\b[^>]*rel="canonical"[^>]*>/gi, '')
    .replace(/<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace('</head>', '<meta name="robots" content="index,follow"></head>');
  // Public dynamic pages may use the general fallback until the next build.
  // Only private entry routes receive noindex in the initial document.
  const privateApp = app.replace('content="index,follow"', 'content="noindex,follow"');
  await Promise.all([
    writeFile(join(dist, "_app.html"), app),
    writeFile(join(dist, "_private.html"), privateApp),
    writeFile(join(dist, "_home.html"), home),
    writeFile(join(dist, "index.html"), publicEntry(app, page.title)),
    ...PRIVATE_ENTRY_PATHS.map((route) => writeRoute(dist, route, privateApp)),
    // Butiken har sin egen navigering och ska behålla sitt tomma appskal.
    ...["/butik", "/butik/angra", "/butik/integritet", "/butik/villkor"]
      .map((route) => writeRoute(dist, route, app)),
  ]);
}
