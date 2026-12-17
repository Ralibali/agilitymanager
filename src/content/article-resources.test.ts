import { describe, expect, it } from "vitest";
import resources from "./article-resources.json";
import partners from "./affiliate-partners.json";
import { ARTICLES } from "./articles";
import { PUBLIC_ROUTES } from "../lib/routes";
import { articleInsuranceLinks } from "../lib/articleInsurance.mjs";
import type { AffiliatePartner } from "../lib/affiliatePolicy.mjs";

const approved = partners as AffiliatePartner[];
const slugs = new Set(ARTICLES.map(article => article.slug));
const routes = new Set(PUBLIC_ROUTES.map(route => route.path));
const newLinks = Object.entries(resources.articles).flatMap(([slug, resource]) =>
  resource.paragraphs.flatMap(text => Array.from(text.matchAll(/\[[^\]]+\]\(([^)]+)\)/g), match => ({ slug, href: match[1] }))),
);

describe("reviewed article reading paths", () => {
  it("connects every published guide to real destinations without self-links or unchecked external sources", () => {
    for (const slug of Object.keys(resources.articles)) expect(slugs.has(slug), slug).toBe(true);
    for (const { slug, href } of newLinks) {
      expect(href).not.toBe(`/blogg/${slug}`);
      if (href.startsWith("/blogg/")) expect(slugs.has(href.slice(7)), href).toBe(true);
      else if (href.startsWith("/")) expect(routes.has(href), href).toBe(true);
      else {
        expect(resources.verifiedSourceUrls, href).toContain(href);
        const url = new URL(href);
        expect(url.protocol).toBe("https:");
        expect(["agilityklubben.se", "www.svenskahoopersklubben.se", "www.skk.se"]).toContain(url.hostname);
        expect(url.username + url.password + url.hash).toBe("");
      }
    }
    for (const article of ARTICLES) {
      const resource = resources.articles[article.slug as keyof typeof resources.articles];
      if (resource) {
        expect(article.updatedAt >= resources.updatedAt).toBe(true);
        expect(article.blocks.some(block => block.type === "h2" && block.text === resource.heading)).toBe(true);
      } else {
        expect(article.updatedAt >= article.publishedAt).toBe(true);
        expect(routes.has(article.cta.to), article.slug).toBe(true);
        const bodyLinks = article.blocks.flatMap(block => block.type === "ul" ? block.items : [block.text])
          .flatMap(text => Array.from(text.matchAll(/\[[^\]]+\]\((\/[^)]+)\)/g), match => match[1]));
        expect(bodyLinks.some(href => href.startsWith("/blogg/")), article.slug).toBe(true);
        for (const href of bodyLinks) {
          expect(href).not.toBe(`/blogg/${article.slug}`);
          if (href.startsWith("/blogg/")) expect(slugs.has(href.slice(7)), href).toBe(true);
          else expect(routes.has(href), href).toBe(true);
        }
      }
    }
  });

  it("places insurance offers only in the two guides with an insurance checklist", () => {
    const withInsurance = ARTICLES.filter(article => articleInsuranceLinks(article.slug, approved).length > 0);
    expect(withInsurance.map(article => article.slug).sort()).toEqual(["forsta-agilitytavlingen-checklista", "planera-tavlingssasong-agility"]);
    for (const article of withInsurance) {
      const links = articleInsuranceLinks(article.slug, approved);
      expect(links.map(link => link.name)).toEqual(["Lassie", "Petson", "Sveland"]);
      expect(article.blocks.some(block => block.type === "p" && block.text.includes("/jamfor-hundforsakring"))).toBe(true);
      for (const link of links) {
        const url = new URL(link.href);
        expect(url.searchParams.get("as")).toBe("2103592373");
        expect(url.searchParams.get("epi2")).toBe(link.placement);
        expect(new URL(url.searchParams.get("url")!).pathname).toBe("/hundforsakring");
        expect([...url.searchParams.keys()].at(-1)).toBe("url");
      }
    }
  });

  it("omits unapproved or cross-channel offers and unknown article slugs", () => {
    expect(articleInsuranceLinks("bygga-saker-traningsbana-agility", approved)).toEqual([]);
    expect(articleInsuranceLinks("__proto__", approved)).toEqual([]);
    expect(articleInsuranceLinks("forsta-agilitytavlingen-checklista", approved.map(partner => ({ ...partner, status: "pending" })))).toEqual([]);
    expect(articleInsuranceLinks("forsta-agilitytavlingen-checklista", approved.map(partner => ({ ...partner, channelId: "2056181186" })))).toEqual([]);
  });
});
