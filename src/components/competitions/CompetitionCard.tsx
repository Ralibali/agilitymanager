import { Link } from "react-router";
import { competitionRegistration, dateRange, shortDate, type UnifiedCompetition } from "@/lib/competitionData";
import { FavoriteButton } from "./FavoriteButton";
import { MatchExplainer } from "./MatchExplainer";
import { MatchScoreBadge } from "./MatchScoreBadge";
import "@/styles/competition-experience.css";

export function CompetitionCard({ comp, showMatch = false, calendarReturnTo }: {
  comp: UnifiedCompetition;
  showMatch?: boolean;
  calendarReturnTo?: string;
}) {
  const deadline = competitionRegistration(comp);
  const d = shortDate(comp.dateStart);
  const status = comp.sourceActive === false ? "Kontrollera uppgifterna"
    : deadline.tone === "open" ? "Anmälan öppen"
    : deadline.label === "Anmälan stängd" ? "Anmälan stängd"
    : deadline.label === "Anmälan har inte öppnat" ? "Öppnar senare"
    : deadline.label === "Anmälningsstatus okänd" ? "Status saknas"
    : deadline.label.replace("Anmälan stänger", "Stänger");
  const multiDay = comp.dateEnd && comp.dateEnd !== comp.dateStart;

  return (
    <article className="am-competition-row">
      <Link to={comp.path} state={{ calendarReturnTo }} className="am-competition-link" aria-label={comp.name} />
      <time className="am-competition-date" dateTime={comp.dateStart ?? undefined} title={dateRange(comp.dateStart, comp.dateEnd)}>
        <strong>{d.day}</strong><span>{d.month}</span>
      </time>
      <div className="am-competition-summary">
        <h3>{comp.name}</h3>
        <p>{[comp.club, comp.location || comp.county].filter(Boolean).join(" · ") || "Plats meddelas av arrangören"}</p>
        <p className="am-competition-sport"><span>{comp.sport}</span>{multiDay && <span> · {dateRange(comp.dateStart, comp.dateEnd)}</span>}</p>
        {showMatch && <MatchScoreBadge comp={comp} className="mt-2" />}
      </div>
      <p className="am-competition-classes">{comp.classes.length ? comp.classes.join(" · ") : "Klasser ej angivna"}</p>
      <span className={`am-competition-status am-status-${deadline.tone}`} title={deadline.label} aria-label={deadline.label}>{status}</span>
      <FavoriteButton compKey={comp.key} className="am-competition-save" />
      {showMatch && <div className="am-competition-match"><MatchExplainer comp={comp} /></div>}
    </article>
  );
}
