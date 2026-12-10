export interface AffiliatePartner {
  id: string;
  name: string;
  channelId: string;
  programId: string;
  status: "approved" | "pending" | "rejected" | "paused";
  verifiedAt: string;
  destination: string;
  bannerUrl: string;
  insuranceUrl?: string;
  description: string;
}

export type AffiliatePlacement = "footer" | "shared-course" | "blog-index" | "blog-article" | "competitions" | "insurance-comparison";
export const AGILITY_CHANNEL_ID: string;
export function approvedPartners(partners: readonly AffiliatePartner[]): AffiliatePartner[];
export function affiliateLinkForPlacement(value: string, placement: AffiliatePlacement): string;
