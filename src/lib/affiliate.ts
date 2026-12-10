import partnerData from "../content/affiliate-partners.json";
import { approvedPartners, type AffiliatePartner, type AffiliatePlacement } from "./affiliatePolicy.mjs";
import { track } from "./analytics";

export { approvedPartners, AGILITY_CHANNEL_ID, affiliateLinkForPlacement } from "./affiliatePolicy.mjs";
export type { AffiliatePartner, AffiliatePlacement } from "./affiliatePolicy.mjs";

export const AFFILIATE_PARTNERS = approvedPartners(partnerData as AffiliatePartner[]);

export function insuranceAffiliate(id: string) {
  return AFFILIATE_PARTNERS.find((partner) => partner.id === id && partner.insuranceUrl);
}

/** Uses the existing consent-gated GA4 transport; navigation never waits for analytics. */
export function trackAffiliateClick(partnerId: string, placement: AffiliatePlacement): void {
  const partner = AFFILIATE_PARTNERS.find((item) => item.id === partnerId);
  if (!partner) return;
  track("affiliate_click", { partner_id: partner.id, program_id: partner.programId, placement });
}
