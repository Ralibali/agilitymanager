import { useMemo } from "react";
import { Link } from "react-router";
import { useUpcomingCompetitions } from "@/hooks/useUpcomingCompetitions";
import { CompetitionLoadError } from "@/components/competitions/CompetitionLoadError";
import { CompetitionPlanningLinks } from "@/components/competitions/CompetitionPlanningLinks";
import { ArrowLeft } from "lucide-react";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { Seo, SITE_URL } from "@/components/Seo";
import { CompetitionCard } from "./CompetitionCard";
import {
  monthLabel,
  registrationOpen,
  type UnifiedCompetition,
} from "@/lib/competitionData";

/** Text som kan bero på vilka tävlingar som hittades, t.ex. klubbens riktiga namn. */
type LandingText = string | ((comps: UnifiedCompetition[]) => string);

/**
 * Generisk landningssida för en delmängd tävlingar (län eller klubb).
 * Renderar SEO-huvud, månadsgrupperad lista och interna länkar.
 */
export function CompetitionLanding({
  kicker,
  title,
  intro,
  seoTitle,
  seoDescription,
  canonicalPath,
  match,
  emptyText,
  noIndexWhenEmpty = false,
  children,
}: {
  kicker: string;
  title: LandingText;
  intro: LandingText;
  seoTitle: LandingText;
  seoDescription: LandingText;
  canonicalPath: string;
  match: (c: UnifiedCompetition) => boolean;
  emptyText: LandingText;
  noIndexWhenEmpty?: boolean;
  children?: (comps: UnifiedCompetition[]) => React.ReactNode;
}) {
  const { competitions: all, loading, refreshing, error, refresh } = useUpcomingCompetitions();


  const comps = useMemo(() => all.filter(match), [all, match]);
  const text = (value: LandingText) => (typeof value === "function" ? value(comps) : value);
  const seoTitleText = text(seoTitle);
  const openCount = comps.filter((c) => registrationOpen(c)).length;

  const groups = useMemo(() => {
    const byMonth = new Map<string, UnifiedCompetition[]>();
    comps.forEach((c) => {
      const key = monthLabel(c.dateStart);
      byMonth.set(key, [...(byMonth.get(key) ?? []), c]);
    });
    return [...byMonth.entries()];
  }, [comps]);

  const jsonLd = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: seoTitleText,
      itemListElement: comps.slice(0, 25).map((c, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: c.name,
        url: `${SITE_URL}${c.path}`,
      })),
    }),
    [comps, seoTitleText],
  );

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Seo
        title={seoTitleText}
        description={text(seoDescription)}
        canonicalPath={canonicalPath}
        noIndex={noIndexWhenEmpty && !loading && !refreshing && !error && comps.length === 0}
        jsonLd={comps.length > 0 ? jsonLd : undefined}
      />
      <SiteNav />
      <PageHero kicker={kicker} title={text(title)}>
        {text(intro)}
      </PageHero>

      <section className="am-calendar-workspace">
        <Reveal>
          <Link
            to="/tavlingar"
            className="inline-flex items-center gap-2 text-sm font-bold text-ink/75 transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" /> Alla tävlingar i Sverige
          </Link>
          <p className="mt-4 text-sm font-semibold text-ink/75">
            {loading || refreshing
              ? "Hämtar tävlingar…"
              : error && all.length === 0 ? "Hämtningen misslyckades" : `${comps.length} kommande ${comps.length === 1 ? "tävling" : "tävlingar"} · ${openCount} med öppen anmälan`}
          </p>
        </Reveal>

        {error && <CompetitionLoadError onRetry={() => void refresh()} busy={refreshing} hasData={all.length > 0} />}

        {!loading && !refreshing && !error && comps.length === 0 && (
          <p className="mt-12 text-lg font-semibold text-ink/75">{text(emptyText)}</p>
        )}

        {groups.map(([month, list]) => (
          <div key={month} className="am-calendar-group">
            <h2 className="am-calendar-month">{month}</h2>
            <div className="am-competition-list">
              {list.map((competition) => <CompetitionCard key={competition.key} comp={competition} />)}
            </div>
          </div>
        ))}

        {children?.(comps)}

        <CompetitionPlanningLinks />
      </section>

      <SiteFooter />
    </div>
  );
}
