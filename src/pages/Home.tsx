import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, BookOpen, CalendarDays, ChevronRight, Flag, Search, Trophy } from "lucide-react";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { HomeCoursePreview } from "@/components/HomeCoursePreview";
import { CompetitionCard } from "@/components/competitions/CompetitionCard";
import { Seo, SITE_URL } from "@/components/Seo";
import { useUpcomingCompetitions } from "@/hooks/useUpcomingCompetitions";
import { PAGE_SEO, seoProps } from "@/lib/pageSeo";
import { competitionCalendarPath, type SportFilterPref } from "@/lib/competitionFilterPrefs";
import { latestArticles } from "virtual:home-articles";
import { blogArticlePath } from "@/lib/routes";
import { fmtDate } from "@/lib/format";
import "@/styles/home-experience.css";

export default function Home() {
  const { competitions, loading, error, refreshing, refresh } = useUpcomingCompetitions();
  const [query, setQuery] = useState("");
  const [county, setCounty] = useState("alla");
  const [sport, setSport] = useState<SportFilterPref>("alla");
  const counties = useMemo(() => [...new Set(competitions.flatMap((item) => item.county ? [item.county] : []))]
    .sort((a, b) => a.localeCompare(b, "sv")), [competitions]);
  const search = query.trim().toLocaleLowerCase("sv");
  const filtered = competitions.filter((item) =>
    (sport === "alla" || item.sport === sport) && (county === "alla" || item.county === county) &&
    (!search || [item.name, item.club, item.location].join(" ").toLocaleLowerCase("sv").includes(search)));
  const calendarPath = competitionCalendarPath({ query, county, sport });
  const first = competitions[0];
  const hasSelection = Boolean(search || county !== "alla" || sport !== "alla");

  function clearFilters() {
    setQuery("");
    setCounty("alla");
    setSport("alla");
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Seo {...seoProps(PAGE_SEO.home)} jsonLd={{
        "@context": "https://schema.org", "@type": "WebSite", name: "AgilityManager", url: SITE_URL,
        inLanguage: "sv-SE", description: PAGE_SEO.home.intro,
      }} />
      <SiteNav />
      <main className="am-home" id="innehall">
        <div className="home-workspace">
          <header className="home-heading">
            <div>
              <h1>Planera banor. Hitta tävlingar.</h1>
              <p>{PAGE_SEO.home.intro}</p>
            </div>
            <Link to="/tavlingar" className="home-button home-button-dark"><CalendarDays size={17} aria-hidden="true" /> Hitta tävling</Link>
          </header>
          <div className="home-hero-grid">
            <HomeCoursePreview />
            <div className="home-side">
              <section className="home-calendar-tile" aria-label="Tävlingsöversikt">
                <div className="home-card-label"><CalendarDays size={18} aria-hidden="true" /> Tävlingskalendern</div>
                <div className="home-stat"><strong>{loading || (error && !first) ? "–" : competitions.length}</strong>
                  <p>{loading ? "Hämtar tävlingar…" : error && !first ? "Kalendern kunde inte laddas" : "pågående och kommande tävlingar i Sverige"}</p>
                </div>
                {first ? <Link to={first.path} className="home-next-event">
                  <div><span>Först i kalendern{first.dateStart && " · " + fmtDate(first.dateStart)}</span><strong>{first.name}</strong></div>
                  <ArrowRight size={19} aria-hidden="true" />
                </Link> : <Link to="/tavlingar" className="home-next-event">Till tävlingskalendern <ArrowRight size={19} aria-hidden="true" /></Link>}
              </section>
              <section className="home-training-tile">
                <Flag size={23} aria-hidden="true" />
                <h2>Nästa träningspass</h2>
                <p>Välj en bana, sätt ett mål för hunden och skriv ner vad ni vill prova nästa gång.</p>
                <Link to="/traning" className="home-text-link">Öppna träningsloggen <ArrowRight size={16} aria-hidden="true" /></Link>
              </section>
            </div>
          </div>

          <div className="home-log-links home-rules-link">
            <Link to="/blogg/regelverk-agility-hoopers-sverige"><BookOpen aria-hidden="true" /><div><strong>Agilityregler 2027</strong><span>Lägre hopphöjder, 7–9 meter mellan hindren och ny gräns för extra large. Gäller från 1 januari 2027.</span></div><ArrowRight aria-hidden="true" /></Link>
          </div>

          <section className="home-section" aria-labelledby="home-calendar-title">
            <div className="home-section-head">
              <div><h2 id="home-calendar-title">Hitta en tävling</h2><p>Sök efter tävling, klubb eller ort.</p></div>
              <Link to={calendarPath} className="home-text-link">Hela kalendern <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
            <div className="home-filters">
              <label className="home-search"><Search size={17} aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Sök tävling, klubb eller ort" aria-label="Sök tävling" /></label>
              <select value={county} onChange={(event) => setCounty(event.target.value)} aria-label="Välj län">
                <option value="alla">Alla län</option>
                {counties.map((name) => <option key={name}>{name}</option>)}
              </select>
              <div className="home-sports" role="group" aria-label="Filtrera på sport">
                {(["alla", "agility", "hoopers"] as const).map((value) => <button type="button" key={value} aria-pressed={value === sport} onClick={() => setSport(value)}>
                  {value === "alla" ? "Alla" : value === "agility" ? "Agility" : "Hoopers"}
                </button>)}
              </div>
            </div>
            {loading && <p role="status" className="home-feedback">Hämtar tävlingar…</p>}
            {error && <div role="alert" className="home-feedback">
              <p>{first ? "Kalendern kunde inte uppdateras. Senast hämtade tävlingar visas." : "Tävlingarna kunde inte hämtas just nu."}</p>
              <button type="button" className="home-text-link" onClick={() => void refresh()} disabled={refreshing}>Försök igen <ArrowRight size={16} aria-hidden="true" /></button>
            </div>}
            {filtered.length > 0 && <>
              <div>{filtered.slice(0, 4).map((item) => <CompetitionCard key={item.key} comp={item} calendarReturnTo={calendarPath} />)}</div>
              <Link to={calendarPath} className="home-results-link">{filtered.length === 1 ? "Visa tävlingen i kalendern" : `Visa alla ${filtered.length} i kalendern`} <ChevronRight size={16} aria-hidden="true" /></Link>
            </>}
            {!loading && !error && !filtered.length && <div className="home-feedback">
              <p>{hasSelection ? "Inga tävlingar matchar ditt urval." : "Det finns inga kommande tävlingar i kalendern just nu."}</p>
              {hasSelection && <button type="button" className="home-text-link" onClick={clearFilters}>Rensa filter <ArrowRight size={16} aria-hidden="true" /></button>}
            </div>}
          </section>

          <div className="home-log-links">
            <Link to="/resultat"><Trophy aria-hidden="true" /><div><strong>Resultatlogg</strong><span>Samla tider, fel och placeringar per hund.</span></div><ArrowRight aria-hidden="true" /></Link>
            <Link to="/mitt-agilitymanager"><Flag aria-hidden="true" /><div><strong>Min översikt</strong><span>Dina hundar, sparade banor och favorittävlingar.</span></div><ArrowRight aria-hidden="true" /></Link>
          </div>
          <section className="home-section" aria-labelledby="home-guides-title">
            <div className="home-section-head"><div><h2 id="home-guides-title">Guider för träning och tävling</h2></div><Link to="/blogg" className="home-text-link">Alla guider <ArrowRight size={16} aria-hidden="true" /></Link></div>
            <div className="home-guide-grid">{latestArticles.map((article) => <Link key={article.slug} to={blogArticlePath(article.slug)} className="home-guide">
              <span className="home-guide-meta"><time dateTime={article.publishedAt}>{fmtDate(article.publishedAt)}</time> · {article.readingMinutes} min</span>
              <h3>{article.title}</h3><p>{article.description}</p><span className="home-guide-more">Läs guiden <ArrowRight size={15} aria-hidden="true" /></span>
            </Link>)}</div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
