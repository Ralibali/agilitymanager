/** Shared by the browser and the insurance prerender. Ad ids are not program ids. */
export const AGILITY_CHANNEL_ID = "2103592373";

const PROGRAMS = {
  "1644319678": { host: "ion.lassie.co", advertId: "1644319682", destinationHost: "www.lassie.co" },
  "1911536954": { host: "on.petson.se", advertId: "1911536957", destinationHost: "www.petson.se" },
  "1962700513": { host: "in.sveland.se", advertId: "1962700516", destinationHost: "sveland.se" },
};

function verifiedClickLink(value, program) {
  try {
    const url = new URL(value);
    const destinations = url.searchParams.getAll("url");
    if (destinations.length > 1 || url.searchParams.has("i")) return false;
    if (destinations.length) {
      const target = new URL(destinations[0]);
      if (target.protocol !== "https:" || target.hostname !== program.destinationHost || target.username || target.password || target.port) return false;
    }
    return url.protocol === "https:"
      && !url.username && !url.password && !url.port && !url.hash
      && url.hostname === program.host && url.pathname === "/t/t"
      && [["as", AGILITY_CHANNEL_ID], ["a", program.advertId], ["t", "2"], ["tk", "1"]]
        .every(([key, expected]) => url.searchParams.getAll(key).length === 1 && url.searchParams.get(key) === expected);
  } catch { return false; }
}

/** Fail closed for another channel, unknown program or edited tracking destination. */
export function approvedPartners(partners) {
  return partners.filter((partner) => {
    const program = PROGRAMS[partner.programId];
    if (!program || partner.status !== "approved" || partner.channelId !== AGILITY_CHANNEL_ID) return false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(partner.verifiedAt)) return false;
    const checkedAt = new Date(`${partner.verifiedAt}T00:00:00Z`);
    if (!Number.isFinite(checkedAt.getTime()) || checkedAt.toISOString().slice(0, 10) !== partner.verifiedAt || checkedAt > new Date()) return false;
    return [partner.bannerUrl, ...(partner.insuranceUrl ? [partner.insuranceUrl] : [])]
      .every((value) => verifiedClickLink(value, program));
  });
}

/** Placement is an editorial constant, never a user id, email or free-text value. */
export function affiliateLinkForPlacement(value, placement) {
  const allowedPlacements = ["footer", "shared-course", "blog-index", "blog-article", "blog-first-competition", "blog-season-planning", "competitions", "insurance-comparison"];
  if (!allowedPlacements.includes(placement)) return value;
  // Keep the approved link intact and change only Adtraction's documented EPI2 field.
  // Preserve a deep-link `url` parameter at the end of the tracking URL.
  const url = new URL(value);
  const target = url.searchParams.get("url");
  if (target !== null) url.searchParams.delete("url");
  url.searchParams.set("epi2", placement);
  if (target !== null) url.searchParams.append("url", target);
  return url.toString();
}
