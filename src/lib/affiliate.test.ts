import { describe, expect, it } from "vitest";
import { approvedPartners, affiliateLinkForPlacement, AGILITY_CHANNEL_ID, type AffiliatePartner } from "./affiliate";
import partnerData from "../content/affiliate-partners.json";

const partner = partnerData.find((item) => item.id === "petson") as AffiliatePartner;

describe("site-specific affiliate approval", () => {
  it("keeps all three verified approvals and preserves their supplied URLs", () => {
    expect(approvedPartners(partnerData as AffiliatePartner[])).toEqual(partnerData);
    expect(partnerData.map((item) => item.id)).toEqual(["lassie", "petson", "sveland"]);
  });

  it("never advertises a pending, rejected or other-site application", () => {
    expect(approvedPartners([
      { ...partner, status: "pending" },
      { ...partner, status: "rejected" },
      { ...partner, status: "paused" },
      { ...partner, channelId: "2056181186" },
      { ...partner, bannerUrl: partner.bannerUrl.replace(AGILITY_CHANNEL_ID, "2056181186") },
    ])).toEqual([]);
  });

  it("distinguishes the program id from the approved text advert id", () => {
    expect(approvedPartners([
      { ...partner, programId: "1924607512" },
      { ...partner, bannerUrl: partner.bannerUrl.replace("a=1911536957", "a=1911536954") },
      { ...partner, programId: "1644319678" },
    ])).toEqual([]);
  });

  it("rejects malformed, deceptive-host, executable and impression URLs", () => {
    expect(approvedPartners([
      { ...partner, bannerUrl: "javascript:alert(1)" },
      { ...partner, bannerUrl: "not a URL" },
      { ...partner, bannerUrl: partner.bannerUrl.replace("on.petson.se", "on.petson.se.example.com") },
      { ...partner, bannerUrl: partner.bannerUrl.replace("https://", "http://") },
      { ...partner, bannerUrl: partner.bannerUrl.replace("on.petson.se", "user:pass@on.petson.se") },
      { ...partner, bannerUrl: partner.bannerUrl.replace("t=2", "t=1") },
      { ...partner, bannerUrl: partner.bannerUrl + "&i=1" },
      { ...partner, insuranceUrl: "javascript:alert(1)" },
    ])).toEqual([]);
  });

  it("rejects ambiguous channel params and a deep link outside the approved brand", () => {
    expect(approvedPartners([
      { ...partner, bannerUrl: partner.bannerUrl + `&as=${AGILITY_CHANNEL_ID}` },
      { ...partner, insuranceUrl: partner.bannerUrl + "&url=https://example.com" },
      { ...partner, insuranceUrl: partner.insuranceUrl + "&url=https://www.petson.se" },
    ])).toEqual([]);
  });

  it("requires a real verification date that is not in the future", () => {
    expect(approvedPartners([
      { ...partner, verifiedAt: "" },
      { ...partner, verifiedAt: "2026-02-31" },
      { ...partner, verifiedAt: "not a date" },
      { ...partner, verifiedAt: "2099-12-10" },
    ])).toEqual([]);
  });
});

describe("placement attribution", () => {
  it("changes only EPI2 and leaves a deep link last without adding personal data", () => {
    const original = new URL(partner.insuranceUrl!);
    const placed = new URL(affiliateLinkForPlacement(partner.insuranceUrl!, "insurance-comparison"));
    expect(placed.searchParams.get("epi2")).toBe("insurance-comparison");
    expect([...placed.searchParams.keys()].at(-1)).toBe("url");
    expect(placed.searchParams.get("url")).toBe(original.searchParams.get("url"));
    original.searchParams.delete("epi2");
    placed.searchParams.delete("epi2");
    expect([...placed.searchParams]).toEqual([...original.searchParams]);
    expect(approvedPartners([{ ...partner, insuranceUrl: affiliateLinkForPlacement(partner.insuranceUrl!, "insurance-comparison") }])).toHaveLength(1);
  });
});
