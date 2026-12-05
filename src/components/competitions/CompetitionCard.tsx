import { Link } from "react-router";
import { CalendarDays, MapPin } from "lucide-react";
import { competitionRegistration, shortDate, type UnifiedCompetition } from "@/lib/competitionData";
import { FavoriteButton } from "./FavoriteButton";
import { MatchExplainer } from "./MatchExplainer";
import { MatchScoreBadge } from "./MatchScoreBadge";

const TONE_STYLE: Record<string, string> = {
  open: "bg-forest text-paper",
  urgent: "bg-tang text-ink",
  closed: "bg-amber-100 text-amber-950",
  unknown: "bg-ink/10 text-ink/80",
};

export function CompetitionCard({ comp, showMatch = true }: { comp: UnifiedCompetition; showMatch?: boolean }) {
  const deadline = competitionRegistration(comp);
  const d = shortDate(comp.dateStart);

  return (
    <div className="group relative flex h-full flex-col rounded-3xl border-2 border-ink bg-[#FCFAF4] p-6 shadow-hard transition-transform duration-300 hover:-translate-y-1.5">
      <Link to={comp.path} className="absolute inset-0 z-10 rounded-3xl" aria-label={comp.name} />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span
            className={`rounded-full px-3 py-1 text-[0.7rem] font-extrabold uppercase tracking-wider ${TONE_STYLE[deadline.tone]}`}
          >
            {deadline.label}
          </span>
          {showMatch && <MatchScoreBadge comp={comp} className="ml-2 align-middle" />}
          <h3 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight [overflow-wrap:anywhere]">{comp.name}</h3>
        </div>
        <span className="grid h-16 w-14 shrink-0 place-items-center rounded-2xl border-2 border-ink bg-cream text-center font-display leading-none">
          <span>
            <span className="block text-2xl">{d.day}</span>
            <span className="block text-sm uppercase">{d.month}</span>
          </span>
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm font-semibold text-ink/75 [overflow-wrap:anywhere]">
        {comp.location && (
          <span className="flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-forest" /> {comp.location}
            {comp.county ? ` · ${comp.county}` : ""}
          </span>
        )}
        {comp.club && (
          <span className="flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4 text-forest" /> {comp.club}
          </span>
        )}
      </div>

      {showMatch && <div className="relative z-20 mt-4">
        <MatchExplainer comp={comp} />
      </div>}

      <div className="mt-auto flex items-center justify-between gap-3 border-t-2 border-dashed border-ink/10 pt-4 pr-12">
        <span className="text-sm font-bold text-ink/75">
          {comp.classes.length ? comp.classes.join(" · ") : "Klasser ej angivna"}
        </span>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wider ${
            comp.sport === "agility" ? "bg-forest/10 text-forest" : "bg-tang/15 text-ember"
          }`}
        >
          {comp.sport}
        </span>
      </div>
      <FavoriteButton compKey={comp.key} className="absolute bottom-4 right-4 z-20 shadow-hard-sm" />
    </div>
  );
}

