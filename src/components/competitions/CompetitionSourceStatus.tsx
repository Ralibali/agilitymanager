import { competitionFreshness, type CompetitionFreshnessInput } from "@/lib/competitionFreshness";

const formatTimestamp = (value: string) => new Date(value).toLocaleString("sv-SE", {
  timeZone: "Europe/Stockholm", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});

export function CompetitionSourceStatus({ competitions }: { competitions: readonly CompetitionFreshnessInput[] }) {
  if (competitions.length === 0) return null;
  const sources = competitionFreshness(competitions).filter((source) => source.total > 0);
  const stale = sources.reduce((sum, source) => sum + source.stale, 0);
  const unknown = sources.reduce((sum, source) => sum + source.unknown, 0);
  return (
    <div className="am-calendar-source text-xs leading-relaxed text-ink/65">
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        <span className="font-semibold text-ink/80">Senaste hämtade uppgift</span>
        {sources.map((source) => (
          <span key={source.sport}>
            <span className="capitalize">{source.sport}</span>{": "}
            {source.latest ? <time dateTime={source.latest}>{formatTimestamp(source.latest)}</time> : "tid saknas"}
          </span>
        ))}
      </p>
      {(stale > 0 || unknown > 0) && (
        <p className="mt-1.5 text-amber-900">
          {stale > 0 && `${stale} ${stale === 1 ? "tävlings" : "tävlingars"} uppgifter är äldre än två dygn. `}
          {unknown > 0 && `${unknown} ${unknown === 1 ? "tävling saknar" : "tävlingar saknar"} en giltig uppdateringstid. `}
          Kontrollera arrangörens sida före anmälan.
        </p>
      )}
    </div>
  );
}
