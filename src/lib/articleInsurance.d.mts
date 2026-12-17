import type { AffiliatePartner, AffiliatePlacement } from "./affiliatePolicy.mjs";

export interface ArticleInsuranceLink {
  id: string;
  name: string;
  placement: AffiliatePlacement;
  href: string;
}

export const ARTICLE_INSURANCE_DISCLOSURE: string;
export function articleInsuranceLinks(slug: string, partners: readonly AffiliatePartner[]): ArticleInsuranceLink[];
