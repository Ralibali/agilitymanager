export interface CompetitionFreshnessInput {
  sport: "agility" | "hoopers";
  fetchedAt?: string | null;
}

const sourceDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Stockholm", year: "numeric", month: "short", day: "numeric",
  hour: "2-digit", minute: "2-digit",
});

export function formatCompetitionFetch(iso: string | null | undefined, now = Date.now()) {
  const time = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(time) && time <= now + 5 * 60_000 ? sourceDate.format(time) : null;
}

/** A recent row does not imply the remaining rows were refreshed as well. */
export function competitionFreshness(competitions: readonly CompetitionFreshnessInput[], now = Date.now()) {
  return (["agility", "hoopers"] as const).map((sport) => {
    const rows = competitions.filter((competition) => competition.sport === sport);
    const times = rows.map((row) => row.fetchedAt ? Date.parse(row.fetchedAt) : NaN);
    const valid = times.filter((time) => Number.isFinite(time) && time <= now + 5 * 60_000);
    return {
      sport,
      total: rows.length,
      latest: valid.length ? new Date(Math.max(...valid)).toISOString() : null,
      stale: valid.filter((time) => now - time > 48 * 60 * 60_000).length,
      unknown: rows.length - valid.length,
    };
  });
}
