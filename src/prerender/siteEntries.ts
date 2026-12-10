import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { renderPage, type PrerenderedPage } from "./competitionPages";
import { PRIVATE_ENTRY_PATHS } from "@/lib/routes";

/** The default document must work even when a host ignores rewrite configuration. */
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
    writeFile(join(dist, "index.html"), home),
    ...PRIVATE_ENTRY_PATHS.map(async (route) => {
      const directory = join(dist, route);
      await mkdir(directory, { recursive: true });
      await Promise.all([
        writeFile(join(directory, 'index.html'), privateApp),
        writeFile(join(dist, `${route}.html`), privateApp),
      ]);
    }),
  ]);
}
