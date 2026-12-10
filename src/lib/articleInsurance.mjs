import { approvedPartners, affiliateLinkForPlacement } from "./affiliatePolicy.mjs";

const placements = {
  "forsta-agilitytavlingen-checklista": "blog-first-competition",
  "planera-tavlingssasong-agility": "blog-season-planning",
};

export const ARTICLE_INSURANCE_DISCLOSURE = "Artikeln innehåller annonslänkar till hundförsäkring. AgilityManager kan få ersättning om du köper via länkarna.";

/** Only articles with an insurance checklist receive these commercial links. */
export function articleInsuranceLinks(slug, partners) {
  const placement = Object.hasOwn(placements, slug) ? placements[slug] : null;
  if (!placement) return [];
  return approvedPartners(partners)
    .filter(partner => partner.insuranceUrl)
    .sort((a, b) => a.name.localeCompare(b.name, "sv"))
    .map(partner => ({
      id: partner.id,
      name: partner.name,
      placement,
      href: affiliateLinkForPlacement(partner.insuranceUrl, placement),
    }));
}
