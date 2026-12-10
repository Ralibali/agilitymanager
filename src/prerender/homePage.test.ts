import { describe, expect, it, vi } from "vitest";
import { latestArticles } from "virtual:home-articles";
import { buildHomePage } from "./homePage";
import { renderPage } from "./competitionPages";
import { writePublicEntries } from "./siteEntries";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { PRIVATE_ENTRY_PATHS } from "@/lib/routes";

// The full article module is allowed at build time and on the blog routes.
// Rendering Home must work without importing it through any client component.
vi.mock("@/content/articles", () => { throw new Error("Home loaded the full article archive"); });

describe("startsidan före JavaScript", () => {
  it("serverar hela startsidan från index.html även utan hosting-rewrites och bevarar ett separat appskal", async () => {
    const dist = await mkdtemp(join(tmpdir(), "agility-public-entry-"));
    const shell = '<html><head><title>Startsida</title><meta name="description" content="Startsidan"><meta name="robots" content="index,follow"><link rel="canonical" href="https://agilitymanager.se/"><script type="application/ld+json">{"@type":"WebSite"}</script></head><body><div id="root"></div><script src="/assets/app.js"></script></body></html>';
    try {
      await writePublicEntries(dist, shell, buildHomePage());
      const index = await readFile(join(dist, "index.html"), "utf8");
      expect(index).toMatch(/<h1\b[^>]*>Planera banor\. Hitta tävlingar\.<\/h1>/);
      expect(index).toContain('href="/banplanerare"');
      expect(index).toContain('href="https://agilitymanager.se/"');
      expect(index).toContain('src="/assets/app.js"');
      expect(await readFile(join(dist, "_home.html"), "utf8")).toBe(index);
      const app = await readFile(join(dist, "_app.html"), "utf8");
      expect(app).toContain('<div id="root"></div>');
      expect(app).toContain('src="/assets/app.js"');
      expect(app).toContain('content="index,follow"');
      expect(app).not.toContain('noindex');
      expect(app).not.toMatch(/<h1|rel="canonical"|application\/ld\+json/);
      expect(app).not.toContain('Startsida');
      expect(app.match(/name="robots"/g)).toHaveLength(1);
      const privateApp = await readFile(join(dist, "_private.html"), "utf8");
      expect(privateApp).toContain('content="noindex,follow"');
      expect(privateApp).not.toMatch(/<h1|rel="canonical"|application\/ld\+json/);
      for (const route of PRIVATE_ENTRY_PATHS) {
        expect(await readFile(join(dist, route, "index.html"), "utf8")).toBe(privateApp);
        expect(await readFile(join(dist, `${route}.html`), "utf8")).toBe(privateApp);
      }
    } finally {
      await rm(dist, { recursive: true, force: true });
    }
  });

  it("visar huvudrubriken, primärlänkarna och de tre senaste guiderna från enbart kortdata", () => {
    const shell = '<html><head></head><body><div id="root"></div></body></html>';
    const html = renderPage(shell, buildHomePage());
    expect(html).toMatch(/<h1\b[^>]*>.+?<\/h1>/);
    expect(html).toContain('href="/banplanerare"');
    expect(html).toContain('href="/tavlingar"');
    expect(html).toContain('href="https://agilitymanager.se/"');
    expect(latestArticles).toHaveLength(3);
    for (const card of latestArticles) {
      expect(Object.keys(card).sort()).toEqual(["description", "publishedAt", "readingMinutes", "slug", "title"]);
      expect(html).toContain(`href="/blogg/${card.slug}"`);
    }
    expect(html).not.toContain('<div id="root"></div>');
  });
});
