type PushCompetition =
  | { sport: "agility"; id: string }
  | { sport: "hoopers"; competition_id: string };

/** Favourite keys use the public source ID; a SHoK database UUID is not a key. */
export function competitionPushTarget(competition: PushCompetition, siteUrl: string) {
  const id = competition.sport === "hoopers" ? competition.competition_id : competition.id;
  return competition.sport === "hoopers"
    ? { key: `h-${id}`, url: `${siteUrl}/tavlingar/hoopers/${encodeURIComponent(id)}` }
    : { key: `a-${id}`, url: `${siteUrl}/tavlingar/${encodeURIComponent(id)}` };
}
