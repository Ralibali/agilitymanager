import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, BookOpen, CalendarDays, ChevronRight, FileDown, Ruler, Search, Trophy } from "lucide-react";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { CourseMap } from "@/components/CourseMap";
import { CompetitionCard } from "@/components/competitions/CompetitionCard";
import { Seo, SITE_URL } from "@/components/Seo";
import { useUpcomingCompetitions } from "@/hooks/useUpcomingCompetitions";
import { PAGE_SEO, seoProps } from "@/lib/pageSeo";
import { courseFromBankEntry } from "@/lib/course";
import { COURSE_BANK } from "@/features/course-planner-v2/courseBank";
import { ARTICLES } from "@/content/articles";
import { blogArticlePath } from "@/lib/routes";
import { fmtDate } from "@/lib/format";
import "@/styles/home-experience.css";

const FEATURED_KEYS = ["sv_hopp_2_teknik_01", "hoopers_1_basic", "sv_agility_1_balans_01"];
const FEATURED_COURSES = FEATURED_KEYS.map((key) => {
  const entry = COURSE_BANK.find((course) => course.key === key);
  if (!entry) throw new Error("Banbiblioteket saknar " + key);
  return courseFromBankEntry(entry);
});
const latestArticles = [...ARTICLES].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 3);

function ArrowCircle() {
  return <span className="arrow-circle" aria-hidden="true"><ArrowRight className="icon-xs" /></span>;
}

export default function Home() {
  const { competitions, loading, error, refreshing, refresh } = useUpcomingCompetitions();
  const [previewSport, setPreviewSport] = useState<"agility" | "hoopers">("agility");
  const [query, setQuery] = useState("");
  const [county, setCounty] = useState("alla");
  const [sport, setSport] = useState<"alla" | "agility" | "hoopers">("alla");
  const previewCourse = FEATURED_COURSES.find((course) => course.sport === previewSport)!;
  const counties = useMemo(() => [...new Set(competitions.flatMap((competition) => competition.county ? [competition.county] : []))].sort((a, b) => a.localeCompare(b, "sv")), [competitions]);
  const filtered = useMemo(() => competitions.filter((competition) =>
    (sport === "alla" || competition.sport === sport) &&
    (county === "alla" || competition.county === county) &&
    (!query.trim() || [competition.name, competition.club, competition.location].join(" ").toLocaleLowerCase("sv").includes(query.trim().toLocaleLowerCase("sv")))
  ), [competitions, county, query, sport]);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Seo {...seoProps(PAGE_SEO.home)} jsonLd={{
        "@context": "https://schema.org", "@type": "WebSite", name: "AgilityManager", url: SITE_URL,
        inLanguage: "sv-SE", description: PAGE_SEO.home.intro,
      }} />
      <SiteNav />
      <main className="am-home" id="innehall">
        <div className="workspace">
          <section className="page-header" aria-label="Introduktion">
            <div className="hero-copy">
              <div className="hero-pill"><span className="sync-dot" aria-hidden="true" /><span>Gratis banplanerare utan konto · För agility och hoopers</span></div>
              <h1 className="page-title">Planera banor. Hitta tävlingar.</h1>
              <p className="page-subtitle">Allt för agility och hoopers på ett ställe. Rita banor direkt i webbläsaren, hitta svenska tävlingar och följ er träning.</p>
            </div>
            <div className="hero-actions">
              <Link to="/banplanerare" className="btn-primary">Börja rita en bana <ArrowRight className="icon-sm" aria-hidden="true" /></Link>
              <Link to="/tavlingar" className="btn-dark">Hitta tävling</Link>
            </div>
          </section>

          <div className="bento-top">
            <Link to="/banplanerare" className="card card-forest card-interactive" aria-label="Öppna den kostnadsfria banplaneraren">
              <div>
                <div className="card-kicker">Gratis banplanerare · Inget konto krävs</div>
                <h2 className="hero-comp-title">Rita agility- och hoopersbanor</h2>
                <div className="hero-comp-meta">
                  <span><Ruler className="icon-xs" aria-hidden="true" /> I riktig meterskala</span>
                  <span><FileDown className="icon-xs" aria-hidden="true" /> Exportera som PDF</span>
                  <span>Dela med träningsgruppen</span>
                </div>
              </div>
              <div className="card-foot"><div className="tag-stack"><span className="forest-pill">Agility</span><span className="forest-pill">Hoopers</span><span className="forest-pill">Gratis</span></div><ArrowCircle /></div>
            </Link>
            <Link to="/tavlingar" className="card card-yellow card-interactive">
              <div>
                <div className="card-kicker">Svenska tävlingskalendern</div>
                <div className="big-stat">{loading ? "…" : error ? "Tävla" : competitions.length}</div>
                <p className="big-stat-label">{error ? "Hitta nästa tävling för dig och din hund" : "kommande och pågående tävlingar i hela Sverige"}</p>
              </div>
              <div className="card-foot"><span className="card-foot-meta">Sök · Filtrera · Spara favoriter</span><ArrowCircle /></div>
            </Link>
          </div>

          <div className="bento-bottom">
            <section className="card card-white" aria-label="Banbibliotek">
              <div className="card-head"><h2 className="card-title">En bana att börja med</h2><Link to="/banor" className="text-link">Alla banor <ChevronRight className="icon-xs" aria-hidden="true" /></Link></div>
              <div className="course-list">
                {FEATURED_COURSES.map((course) => <Link key={course.slug} to={"/banplanerare?template=" + course.slug} className="course-row home-course-row">
                  <span className="home-course-thumb" aria-hidden="true"><CourseMap course={course} showNumbers={false} /></span>
                  <div className="row-main"><div className="row-title">{course.name}</div><div className="row-sub">{course.level} · {course.field.join(" × ")} m</div></div>
                  <span className={"place-tag" + (course.sport === "agility" ? " is-highlight" : "")}>{course.sport === "agility" ? "Agility" : "Hoopers"}</span>
                  <ArrowRight className="icon-xs" aria-hidden="true" />
                </Link>)}
              </div>
            </section>
            <section className="card card-stone" aria-label="Träning och resultatlogg">
              <div>
                <div className="card-head"><h2 className="card-title">Se hur ni utvecklas</h2></div>
                <div className="feature-list">
                  <Link className="feature-row" to="/resultat"><span className="feature-icon"><Trophy className="icon-sm" aria-hidden="true" /></span><div><div className="row-title">Resultatlogg per hund</div><div className="row-sub">Spara tider, fel, placeringar och meriter</div></div><ArrowRight className="icon-xs" aria-hidden="true" /></Link>
                  <Link className="feature-row" to="/traning"><span className="feature-icon"><CalendarDays className="icon-sm" aria-hidden="true" /></span><div><div className="row-title">Planera nästa träningspass</div><div className="row-sub">Välj bana, sätt ett mål och följ upp</div></div><ArrowRight className="icon-xs" aria-hidden="true" /></Link>
                </div>
              </div>
              <Link to="/mitt-agilitymanager" className="training-strip"><span>Banor, hundar och favoriter</span><strong>Din översikt →</strong></Link>
            </section>
          </div>

          <section className="section-block" aria-label="Banplanerare">
            <div className="section-header"><div><h2 className="section-title">Från första hinder till träningsklar bana.</h2><p className="section-sub">Utgå från en färdig bana. Öppna den i planeraren, anpassa och dela med gruppen.</p></div><Link to="/banplanerare" className="btn-secondary">Rita från grunden <ArrowRight className="icon-xs" aria-hidden="true" /></Link></div>
            <div className="planner-shell">
              <div className="planner-toolbar">
                <div className="segmented" role="group" aria-label="Visa exempelbana för gren">
                  {(["agility", "hoopers"] as const).map((value) => <button key={value} type="button" className={"seg-btn" + (previewSport === value ? " is-active" : "")} aria-pressed={previewSport === value} onClick={() => setPreviewSport(value)}>{value === "agility" ? "Agility" : "Hoopers"}</button>)}
                </div>
                <p className="home-course-meta">{previewCourse.name} · {previewCourse.field.join(" × ")} m</p>
              </div>
              <div className="home-preview-wrap"><CourseMap course={previewCourse} className="home-course-preview" /></div>
              <div className="planner-footer"><span>{previewCourse.level} · Inget konto krävs</span><Link to={"/banplanerare?template=" + previewCourse.slug} className="btn-primary btn-primary-sm">Öppna och anpassa banan <ArrowRight className="icon-xs" aria-hidden="true" /></Link></div>
            </div>
          </section>

          <section className="section-block" aria-label="Svenska tävlingskalendern">
            <div className="section-header"><div><h2 className="section-title">Hitta ert nästa mål.</h2><p className="section-sub">Bläddra bland kommande tävlingar. I kalendern finns hundmatchning, karta och kalenderexport.</p></div><Link to="/tavlingar" className="btn-secondary">Hela kalendern <ArrowRight className="icon-xs" aria-hidden="true" /></Link></div>
            <div className="filter-bar">
              <label className="search-box"><Search className="icon-xs" aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Sök tävling, klubb eller ort…" aria-label="Sök tävling" /></label>
              <select className="filter-select" value={county} onChange={(event) => setCounty(event.target.value)} aria-label="Välj län"><option value="alla">Alla län</option>{counties.map((name) => <option key={name}>{name}</option>)}</select>
              <div className="class-pills" role="group" aria-label="Filtrera på sport">{(["alla", "agility", "hoopers"] as const).map((value) => <button type="button" key={value} className={"pill-btn" + (value === sport ? " is-active" : "")} aria-pressed={value === sport} onClick={() => setSport(value)}>{value === "alla" ? "Alla" : value === "agility" ? "Agility" : "Hoopers"}</button>)}</div>
            </div>
            {loading ? <p role="status" className="home-feedback">Hämtar tävlingar…</p> : error ? <div role="alert" className="home-feedback"><p>Tävlingarna kunde inte hämtas just nu.</p><button type="button" className="btn-secondary" onClick={() => void refresh()} disabled={refreshing}>{refreshing ? "Hämtar…" : "Försök igen"}</button></div> : filtered.length ? <><div>{filtered.slice(0, 4).map((competition) => <CompetitionCard key={competition.key} comp={competition} />)}</div><p className="section-sub" role="status">Visar {Math.min(filtered.length, 4)} av {filtered.length} tävlingar i ditt urval.</p></> : <div className="home-feedback"><p>Inga tävlingar matchar ditt urval.</p><button type="button" className="btn-secondary" onClick={() => { setQuery(""); setCounty("alla"); setSport("alla"); }}>Visa alla tävlingar</button></div>}
          </section>

          <section className="section-block" aria-label="Kunskapsbanken">
            <div className="section-header"><div><h2 className="section-title">Mer att ta med ut på planen.</h2><p className="section-sub">Guider för bandesign, träning och tävling.</p></div><Link to="/blogg" className="btn-secondary">Alla guider <BookOpen className="icon-xs" aria-hidden="true" /></Link></div>
            <div className="home-guide-grid">{latestArticles.map((article) => <Link key={article.slug} to={blogArticlePath(article.slug)} className="home-guide"><time dateTime={article.publishedAt}>{fmtDate(article.publishedAt)} · {article.readingMinutes} min läsning</time><h3>{article.title}</h3><p>{article.description}</p><span className="text-link">Läs guiden <ArrowRight className="icon-xs" aria-hidden="true" /></span></Link>)}</div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
