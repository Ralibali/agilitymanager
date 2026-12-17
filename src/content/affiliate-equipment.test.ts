import { describe, expect, it } from "vitest";
import { FIRSTVET_EQUIPMENT_CATALOGUE as catalogue } from "./affiliate-equipment";
import { getArticle } from "./articles";

describe("FirstVet equipment activation requirements", () => {
  it("keeps the not-applied AgilityManager partnership disabled without borrowed links", () => {
    expect(catalogue.channelId).toBe("2103592373");
    expect(catalogue.programId).toBe("1615741776");
    expect(catalogue.status).toBe("approval-required");
    expect(catalogue.applicationStatus).toBe("not-applied");
    expect(catalogue.approved).toBe(false);
    expect(catalogue.publicPlacementEnabled).toBe(false);
    expect(catalogue.approvalVerifiedAt).toBeNull();
    expect(catalogue.products.every((product) => product.trackingUrl === null)).toBe(true);
    expect(JSON.stringify(catalogue)).not.toContain("2056181186");
  });

  it("has seven distinct verified products, exact merchant destinations and real planned article placements", () => {
    expect(catalogue.products.map((product) => product.sku)).toEqual(["24310", "24316", "24308", "17159", "17157", "30415", "30416"]);
    expect(new Set(catalogue.products.map((product) => product.id)).size).toBe(7);
    expect(catalogue.plannedMaxProductsPerArticle).toBeLessThanOrEqual(3);
    for (const product of catalogue.products) {
      expect(product.feedId).toBe(374);
      const url = new URL(product.productUrl);
      expect(url.protocol).toBe("https:");
      expect(url.hostname).toBe("firstvet.com");
      expect(url.pathname.startsWith("/sv/butik/produkt/")).toBe(true);
      expect([...url.searchParams.keys()].sort()).toEqual(["options", "values"]);
      expect(url.username + url.password + url.hash).toBe("");
      expect(product.placementArticleSlugs.length).toBeGreaterThan(0);
      for (const slug of product.placementArticleSlugs) expect(getArticle(slug), slug).toBeDefined();
      // Staged catalogue must not become a stale price or availability source.
      expect(product).not.toHaveProperty("price");
      expect(product).not.toHaveProperty("inStock");
      expect(product).not.toHaveProperty("feedPrice");
    }
  });
});
