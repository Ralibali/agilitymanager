import { describe, expect, it, vi } from "vitest";
import { latestArticles } from "virtual:home-articles";
import { buildHomePage } from "./homePage";
import { renderPage } from "./competitionPages";
import { writePublicEntries } from "./siteEntries";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { tmpdir } from "node:os";
import { PRIVATE_ENTRY_PATHS } from "@/lib/routes";

// The full article module is allowed at build time and on the blog routes.
// Rendering Home must work without importing it through any client component.
vi.mock("@/content/articles", () => { throw new Error("Home loaded the full article archive"); });

describe("startsidan före JavaScript", () => {
  it("routes every private entry to its noindex document before the public hosting fallback", async () => {
    const config = JSON.parse(await readFile(new URL('../../vercel.json', import.meta.url), 'utf8')) as {
      rewrites: Array<{ source: string; destination: string }>;
    };
    const fallbackIndex = config.rewrites.findIndex((route) => route.source === '/(.*)');
    expect(fallbackIndex).toBeGreaterThan(0);
    for (const path of PRIVATE_ENTRY_PATHS) {
      const index = config.rewrites.findIndex((route) => route.source === path);
      expect(index, path).toBeGreaterThanOrEqual(0);
      expect(index, path).toBeLessThan(fallbackIndex);
      expect(config.rewrites[index].destination, path).toBe('/_private.html');
    }
  });

  it("visar vanliga menylänkar utan JS och sätter startsidans metadata enbart på / före React", async () => {
    const dist = await mkdtemp(join(tmpdir(), "agility-entry-nav-"));
    const shell = '<html><head><title>AgilityManager</title></head><body><div id="root"></div></body></html>';
    try {
      const page = buildHomePage();
      await writePublicEntries(dist, shell, page);
      const entry = await readFile(join(dist, "index.html"), "utf8");
      expect(entry).toContain("<title>AgilityManager</title>");
      expect(entry).not.toMatch(/<h1|<link[^>]*canonical|application\/ld\+json/);
      expect(entry).toMatch(/<nav\b[^>]*id="entry-nav"/);
      for (const path of ["/tavlingar", "/banplanerare", "/traning", "/blogg"]) {
        expect(entry.split(`href="${path}"`), path).toHaveLength(2);
      }
      const script = entry.match(/<script>([\s\S]*?)<\/script>/)?.[1];
      expect(script).toBeTruthy();
      for (const pathname of ["/", "/tavlingar/10257", "/bana/ny", "/finns-inte"]) {
        const remove = vi.fn();
        const append = vi.fn();
        const document = { title: "AgilityManager", head: { append }, createElement: () => ({}), getElementById: () => ({ remove }) };
        runInNewContext(script!, { location: { pathname }, document });
        if (pathname === "/") {
          expect(document.title).toBe(page.title);
          expect(append).toHaveBeenCalledExactlyOnceWith({ rel: "canonical", href: "https://agilitymanager.se/" });
          expect(remove).not.toHaveBeenCalled();
        } else {
          expect(document.title).toBe("AgilityManager");
          expect(append).not.toHaveBeenCalled();
          expect(remove).toHaveBeenCalledOnce();
        }
      }
    } finally {
      await rm(dist, { recursive: true, force: true });
    }
  });

  it("bevarar neutral HTML för generell routing och en separat fullständig startsida", async () => {
    const dist = await mkdtemp(join(tmpdir(), "agility-public-entry-"));
    const shell = '<html><head><title>Startsida</title><meta name="description" content="Startsidan"><meta name="robots" content="index,follow"><link rel="canonical" href="https://agilitymanager.se/"><script type="application/ld+json">{"@type":"WebSite"}</script></head><body><div id="root"></div><script src="/assets/app.js"></script></body></html>';
    try {
      await writePublicEntries(dist, shell, buildHomePage());
      const home = await readFile(join(dist, "_home.html"), "utf8");
      expect(home).toMatch(/<h1\b[^>]*>Planera banor\. Hitta tävlingar\.<\/h1>/);
      expect(home).toContain('href="/banplanerare"');
      expect(home).toContain('href="https://agilitymanager.se/"');
      expect(home).toContain('src="/assets/app.js"');
      const app = await readFile(join(dist, "_app.html"), "utf8");
      for (const path of ["/butik", "/butik/angra", "/butik/integritet", "/butik/villkor"]) {
        expect(await readFile(join(dist, path, "index.html"), "utf8")).toBe(app);
        expect(await readFile(join(dist, `${path}.html`), "utf8")).toBe(app);
      }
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
    expect(html).toContain('href="/blogg/regelverk-agility-hoopers-sverige"');
    expect(html).toContain('href="https://agilitymanager.se/"');
    expect(latestArticles).toHaveLength(3);
    for (const card of latestArticles) {
      expect(Object.keys(card).sort()).toEqual(["description", "publishedAt", "readingMinutes", "slug", "title"]);
      expect(html).toContain(`href="/blogg/${card.slug}"`);
    }
    expect(html).not.toContain('<div id="root"></div>');
  });
});
