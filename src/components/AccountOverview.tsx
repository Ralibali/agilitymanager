import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, CalendarDays, ChevronRight, MapPin } from "lucide-react";
import { loadTraining, type TrainingSession } from "@/features/training/trainingPlans";
import { useUpcomingCompetitions } from "@/hooks/useUpcomingCompetitions";
import { useDogProfile } from "@/lib/dogMatch";
import { DISCIPLINES, ordinal, useDogResults } from "@/lib/dogResults";
import { useFavoriteCompetitions } from "@/lib/favoriteCompetitions";
import { fmtDate } from "@/lib/format";

function ArrowCircle() {
  return <span className="am-arrow-circle" aria-hidden><ArrowRight size={16} strokeWidth={1.5} /></span>;
}

function readTraining(): { sessions: TrainingSession[]; error: boolean } {
  try { return { sessions: loadTraining(), error: false }; }
  catch { return { sessions: [], error: true }; }
}

/** Juice overview populated exclusively from the app's real stores. */
export function AccountOverview({ name }: { name?: string }) {
  const { profiles } = useDogProfile();
  const { store } = useDogResults();
  const favorites = useFavoriteCompetitions();
  const calendar = useUpcomingCompetitions();
  const [training, setTraining] = useState(readTraining);

  useEffect(() => {
    const refresh = () => setTraining(readTraining());
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const dogs = profiles.filter((dog) => dog.name.trim());
  const nextCompetition = calendar.competitions.find((competition) => favorites.keys.includes(competition.key));
  const upcomingTraining = training.sessions.filter((session) => !session.completed).sort((a, b) => a.date.localeCompare(b.date))[0];
  const firstName = name?.trim().split(/\s+/)[0];
  const dateLabel = new Intl.DateTimeFormat("sv-SE", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

  return (
    <section className="am-workspace am-dashboard-overview" aria-label="Din översikt">
      <header className="am-page-header">
        <div>
          <h1 className="am-page-title">{firstName ? `Hej ${firstName}` : "Din översikt"}</h1>
          <p className="am-page-subtitle"><span className="capitalize">{dateLabel}</span><span aria-hidden>·</span><span>{dogs.length ? `${dogs.length} ${dogs.length === 1 ? "hund" : "hundar"}` : "Din agility börjar här"}</span></p>
        </div>
        <Link className="am-button am-button-primary" to="/tavlingar">Tävlingskalender <ArrowRight size={18} strokeWidth={1.5} aria-hidden /></Link>
      </header>

      <div className="am-bento">
        <Link to={nextCompetition?.path ?? "/tavlingar"} className="am-overview-card am-card-forest am-card-interactive">
          <div>
            <p className="am-card-kicker">{nextCompetition ? "Nästa sparade tävling" : "Nästa tävlingsmål"}</p>
            <h2 className="am-hero-title">{calendar.loading ? "Hämtar tävlingskalendern…" : nextCompetition?.name ?? "Vad siktar ni på?"}</h2>
            {nextCompetition ? (
              <div className="am-hero-meta">
                <span><CalendarDays size={15} aria-hidden />{nextCompetition.dateStart ? fmtDate(nextCompetition.dateStart) : "Datum saknas"}</span>
                {nextCompetition.club && <span><MapPin size={15} aria-hidden />{nextCompetition.club}</span>}
              </div>
            ) : <p className="am-hero-description">{calendar.error ? "Kalendern kunde inte hämtas just nu. Öppna den för att försöka igen." : "Hitta en tävling som passar er. Spara den med hjärtat så visas den här."}</p>}
          </div>
          <div className="am-card-foot"><span className="am-card-foot-meta">{nextCompetition ? "Se tävling och anmälan" : "Utforska kalendern"}</span><ArrowCircle /></div>
        </Link>
        <Link to="/tavlingar" className="am-overview-card am-card-yellow am-card-interactive" aria-label="Öppna tävlingskalendern">
          <div>
            <p className="am-card-kicker">Tävlingskalendern</p>
            <p className="am-big-stat">{calendar.loading || calendar.error ? "—" : calendar.competitions.length}</p>
            <p className="am-big-stat-label">{calendar.loading ? "hämtar kommande tävlingar" : calendar.error ? "kan inte hämtas just nu" : "kommande tävlingar i kalendern"}</p>
          </div>
          <div className="am-card-foot"><span className="am-card-foot-meta">{favorites.count} sparade favoriter</span><ArrowCircle /></div>
        </Link>
      </div>

      <div className="am-bento">
        <section className="am-overview-card am-card-white" aria-labelledby="recent-results-heading">
          <div className="am-card-head"><h2 id="recent-results-heading" className="am-card-title">Senaste resultat</h2><Link to="/resultat" className="am-text-link">Visa alla <ChevronRight size={15} aria-hidden /></Link></div>
          {store.results.length ? (
            <ul className="am-result-list">{store.results.slice(0, 3).map((run) => {
              const dog = profiles.find((item) => item.id === run.dogId);
              return <li key={run.id} className="am-result-row">
                <span className="am-initial-avatar" aria-hidden>{dog?.name.trim().slice(0, 1).toLocaleUpperCase("sv") || "•"}</span>
                <div className="am-row-main"><p className="am-row-title">{dog?.name ? `${dog.name} · ` : ""}{run.competitionName}</p><p className="am-row-sub">{fmtDate(run.date)} · {DISCIPLINES.find((item) => item.value === run.discipline)?.label} {run.level}</p></div>
                <span className={`am-place-tag${run.placement === 1 ? " is-first" : ""}`} aria-label={run.placement ? `Placering ${run.placement}` : "Placering saknas"}>{run.placement ? ordinal(run.placement) : "—"}</span>
                <span className="am-points-value">{run.disqualified ? "Disk" : run.faults === null ? "—" : `${run.faults.toLocaleString("sv-SE")} fel`}</span>
              </li>;
            })}</ul>
          ) : <div className="am-overview-empty"><p>Varje lopp säger något.</p><span>Logga ert första resultat och följ utvecklingen över tid.</span><Link to="/resultat" className="am-text-link">Logga ett lopp <ArrowRight size={15} aria-hidden /></Link></div>}
        </section>
        <section className="am-overview-card am-card-stone" aria-labelledby="my-dogs-heading">
          <div>
            <div className="am-card-head"><h2 id="my-dogs-heading" className="am-card-title">Mina hundar</h2><Link to="/tavlingar" className="am-text-link">Hantera <ChevronRight size={15} aria-hidden /></Link></div>
            {dogs.length ? <ul className="am-dog-list">{dogs.slice(0, 3).map((dog) => <li key={dog.id} className="am-dog-row">
              <span className="am-initial-avatar" aria-hidden>{dog.name.trim().slice(0, 1).toLocaleUpperCase("sv")}</span>
              <div className="am-row-main"><p className="am-row-title">{dog.name}</p><p className="am-row-sub">{dog.size} · {dog.sport === "hoopers" ? dog.hoopersLevel : dog.agilityLevel}</p></div>
              <div className="am-dog-row-stat"><strong>{store.results.filter((run) => run.dogId === dog.id).length}</strong><span>lopp</span></div>
            </li>)}</ul> : <div className="am-overview-empty"><p>En kalender som passar din hund.</p><span>Lägg till namn, storlek och klass i tävlingskalendern.</span><Link to="/tavlingar" className="am-text-link">Lägg till din hund <ArrowRight size={15} aria-hidden /></Link></div>}
          </div>
          <Link to="/traning" className="am-training-strip"><span>{training.error ? "Träningsplanering" : "Nästa planerade pass"}</span><strong>{training.error ? "Kontrollera sparade pass" : upcomingTraining ? fmtDate(upcomingTraining.date) : "Planera ett pass"}</strong><ChevronRight size={15} aria-hidden /></Link>
        </section>
      </div>
      <p className="am-storage-note">Resultat, favoriter och träningspass visas från den här webbläsaren.</p>
    </section>
  );
}
