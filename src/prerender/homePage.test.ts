import { describe, expect, it, vi } from "vitest";
import { latestArticles } from "virtual:home-articles";
import { buildHomePage } from "./homePage";
import { renderPage } from "./competitionPages";

// The full article module is allowed at build time and on the blog routes.
// Rendering Home must work without importing it through any client component.
vi.mock("@/content/articles", () => { throw new Error("Home loaded the full article archive"); });

describe("startsidan före JavaScript", () => {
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
