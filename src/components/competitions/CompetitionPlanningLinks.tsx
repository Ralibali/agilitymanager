import { calendarTraining } from "@/lib/calendarTraining";
import { Link } from "react-router";
import { ArrowRight } from "lucide-react";

export function CompetitionPlanningLinks() {
  return (
    <div className="am-calendar-next">
      <section className="am-detail-panel am-detail-panel-forest">
        <h2>Träna inför nästa start.</h2>
        <p className="mt-3">{calendarTraining.example}</p>
        <p className="mt-3 text-sm leading-relaxed">{calendarTraining.storage}</p>
        <Link to={calendarTraining.href} className="mt-3 inline-block font-semibold underline underline-offset-4">
          {calendarTraining.label}
        </Link>
        <p className="mt-6">Rita en träningsbana, kontrollera linjerna och dela upplägget med klubben.</p>
        <Link to="/banplanerare" className="am-calendar-button am-calendar-button-primary mt-6">Öppna banplaneraren<ArrowRight className="h-4 w-4" aria-hidden /></Link>
      </section>
      <section className="am-detail-panel bg-cream">
        <h2>Kunskap som följer med.</h2>
        <p className="mt-3 text-sm leading-relaxed text-ink/65">Guider om regler, bandesign och träning för både agility och hoopers.</p>
        <Link to="/blogg" className="am-calendar-button mt-6">Läs guiderna<ArrowRight className="h-4 w-4" aria-hidden /></Link>
      </section>
    </div>
  );
}
