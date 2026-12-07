import { Link, useLocation } from "react-router";
import { calendarReturnPath } from "@/lib/competitionFilterPrefs";
import { ArrowLeft, ArrowRight, CalendarPlus, ExternalLink, MapPin, RefreshCw, Trophy } from "lucide-react";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { CompetitionCard } from "./CompetitionCard";
import { FavoriteButton } from "./FavoriteButton";
import { MatchExplainer } from "./MatchExplainer";
import {
  buildIcs,
  dateRange,
  competitionRegistration,
  downloadIcs,
  longDate,
  type UnifiedCompetition,
} from "@/lib/competitionData";
import { formatCompetitionFetch } from "@/lib/competitionFreshness";
import { SITE_URL } from "@/components/Seo";
import { countySlug } from "@/lib/swedishCounties";
import { slugify } from "@/lib/competitionSlug";

export interface DetailFact {
  label: string;
  value: string;
}

export function CompetitionDetailView({
  comp,
  facts,
  updatedAt,
  related,
  notes,
}: {
  comp: UnifiedCompetition;
  facts: DetailFact[];
  updatedAt: string | null;
  related: UnifiedCompetition[];
  notes?: string;
}) {
  const calendarReturnTo = calendarReturnPath(useLocation().state);
  const deadline = competitionRegistration(comp);
  const lastFetch = formatCompetitionFetch(updatedAt);
  const provisional = (comp.status ?? "").toLowerCase().includes("ansökt");
  const todayIso = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(new Date());
  const sourceUrl = comp.sourceUrl && /^https?:\/\//i.test(comp.sourceUrl) ? comp.sourceUrl : null;
  const started = !!comp.dateStart && comp.dateStart.slice(0, 10) <= todayIso;
  const resultParams = new URLSearchParams({
    tavling: comp.name,
    key: comp.key,
    sport: comp.sport,
    ...(comp.dateStart ? { datum: comp.dateStart.slice(0, 10) } : {}),
  });

  const handleIcs = () => {
    downloadIcs(
      `${comp.sport}-${comp.id}`,
      buildIcs({
        id: `${comp.sport}-${comp.id}`,
        name: comp.name,
        club: comp.club,
        location: comp.location,
        dateStart: comp.dateStart,
        dateEnd: comp.dateEnd,
        url: `${SITE_URL}${comp.path}`,
        description: `${comp.name} — ${comp.club || "arrangör okänd"}, ${comp.location}. Se detaljer på AgilityManager: ${SITE_URL}${comp.path}`,
      }),
    );
  };

  return (
    <div className="min-h-screen bg-paper text-ink">
      <SiteNav />
      <main className="am-detail-main">
        <Link to={calendarReturnTo} className="am-detail-back"><ArrowLeft className="h-4 w-4" aria-hidden />Till tävlingskalendern</Link>
        <header>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`am-competition-status am-status-${deadline.tone}`}>{deadline.label}</span>
            <span className="rounded-full border border-ink/15 px-3 py-1 text-xs capitalize text-ink/70">{comp.sport}</span>
            {provisional && <span className="text-xs text-ink/60">Ej fastställd · {comp.status}</span>}
          </div>
          <h1 className="am-detail-title">{comp.name}</h1>
          <div className="am-detail-meta">
            <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" aria-hidden />{comp.location || "Plats ej angiven"}{comp.county && <> · <Link to={`/tavlingar/lan/${countySlug(comp.county)}`}>{comp.county} län</Link></>}</span>
            <span>{dateRange(comp.dateStart, comp.dateEnd)}</span>
            {comp.club && <Link to={`/tavlingar/klubb/${slugify(comp.club)}`}>{comp.club}</Link>}
          </div>
          {comp.sourceActive === false && <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">Den här posten finns inte i den aktuella kalendern. Kontrollera uppgifterna hos arrangören.</p>}
          <div className="am-detail-actions">
            {sourceUrl && <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="am-calendar-button am-calendar-button-primary">{comp.sport === "agility" ? "Visa tävlingen i Agida" : "Visa hos arrangören"}<ExternalLink className="h-4 w-4" aria-hidden /></a>}
            <button type="button" onClick={handleIcs} className="am-calendar-button"><CalendarPlus className="h-4 w-4" aria-hidden />Lägg i kalendern</button>
            <FavoriteButton compKey={comp.key} variant="pill" />
            {started && <Link to={`/resultat?${resultParams}`} className="am-calendar-button"><Trophy className="h-4 w-4" aria-hidden />Logga resultat</Link>}
          </div>
          <p className="mt-5 flex items-center gap-2 text-xs leading-relaxed text-ink/60"><RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden /><span>{lastFetch ? <>Senast hämtat <time dateTime={updatedAt ?? undefined}>{lastFetch}</time>.</> : "Tidpunkt för senaste hämtning saknas."} Kontrollera aktuell information hos arrangören före anmälan.</span></p>
        </header>

        <div className="am-detail-grid">
          <section className="am-detail-panel">
            <h2>Tävlingsinformation</h2>
            <dl className="am-detail-facts">{facts.map((fact) => <div key={fact.label} className="am-detail-fact"><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>
            {comp.classes.length > 0 && <div className="mt-7"><h3 className="text-sm font-medium">Klasser</h3><div className="mt-3 flex flex-wrap gap-2">{comp.classes.map((name, index) => <span key={`${name}-${index}`} className="rounded-full border border-ink/15 px-3 py-1 text-xs text-ink/70">{name}</span>)}</div></div>}
            <div className="mt-7 am-competition-match"><MatchExplainer comp={comp} variant="detail" /></div>
            {notes && <p className="mt-7 whitespace-pre-line text-sm leading-relaxed text-ink/70">{notes}</p>}
          </section>
          <aside className="am-detail-panel am-detail-panel-forest">
            <h2>Från plan till start.</h2>
            <p className="mt-3">Samla det ni behöver inför tävlingsdagen och gör plats för bra träning på vägen.</p>
            <ol><li>Spara tävlingen så hittar du tillbaka.</li><li>Kontrollera sista anmälningsdagen{comp.registrationCloses ? `: ${longDate(comp.registrationCloses)}` : " hos arrangören"}.</li><li>Rita en träningsbana och dela upplägget med klubben.</li></ol>
            <Link to="/banplanerare" className="am-calendar-button am-calendar-button-primary">Rita träningsbanan<ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </aside>
        </div>
        {related.length > 0 && <section className="am-calendar-group mt-12" aria-label="Fler tävlingar"><h2 className="am-calendar-month">Fler kommande tävlingar</h2><div className="am-competition-list">{related.map((competition) => <CompetitionCard key={competition.key} comp={competition} calendarReturnTo={calendarReturnTo} />)}</div></section>}
      </main>
      <SiteFooter />
    </div>
  );
}
