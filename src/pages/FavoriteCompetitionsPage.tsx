import { useMemo } from "react";
import { Link } from "react-router";
import { useSavedCompetitions } from "@/hooks/useSavedCompetitions";
import { CompetitionLoadError } from "@/components/competitions/CompetitionLoadError";
import { ArrowRight, Heart, Trash2 } from "lucide-react";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { PageHero } from "@/components/PageHero";
import { Reveal } from "@/components/Reveal";
import { Seo } from "@/components/Seo";
import { CompetitionCard } from "@/components/competitions/CompetitionCard";
import {
  monthLabel,
  type UnifiedCompetition,
} from "@/lib/competitionData";
import { useFavoriteCompetitions } from "@/lib/favoriteCompetitions";
import { PushReminderCard } from "@/components/competitions/PushReminderCard";

export default function FavoriteCompetitionsPage() {
  const { keys, count, clear } = useFavoriteCompetitions();
  const { competitions: all, loading, refreshing, error, refresh } = useSavedCompetitions(keys);

  const favorites = useMemo(() => all.filter((c) => keys.includes(c.key)), [all, keys]);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm" }).format(new Date());
  const upcoming = useMemo(() => favorites.filter((competition) => competition.sourceActive !== false && (competition.dateEnd ?? competition.dateStart ?? "9999") >= today), [favorites, today]);
  const earlier = useMemo(() => favorites.filter((competition) => competition.sourceActive === false || (competition.dateEnd ?? competition.dateStart ?? "9999") < today), [favorites, today]);
  const missing = new Set(keys).size - favorites.length;

  const groups = useMemo(() => {
    const byMonth = new Map<string, UnifiedCompetition[]>();
    upcoming.forEach((c) => {
      const key = monthLabel(c.dateStart);
      byMonth.set(key, [...(byMonth.get(key) ?? []), c]);
    });
    return [...byMonth.entries()];
  }, [upcoming]);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Seo
        title="Mina favorittävlingar | AgilityManager"
        description="Din egen lista med sparade agility- och hooperstävlingar — datum, klasser och sista anmälningsdag samlat på ett ställe."
        canonicalPath="/tavlingar/favoriter"
        noIndex
      />
      <SiteNav />
      <PageHero kicker="Mina favoriter" title="Tävlingarna du sparat.">
        Spara tävlingar med hjärtat i kalendern så hamnar de här. Listan sparas i
        den här webbläsaren — inget konto behövs.
      </PageHero>

      <section className="am-calendar-workspace">
        <Reveal>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/tavlingar"
              className="am-calendar-button am-calendar-button-primary"
            >
              Till tävlingskalendern <ArrowRight className="h-4 w-4" />
            </Link>
            {count > 0 && (
              <button
                onClick={() => { if (window.confirm("Ta bort alla sparade favoriter från den här webbläsaren?")) clear(); }}
                className="am-calendar-button"
              >
                <Trash2 className="h-4 w-4" /> Töm listan
              </button>
            )}
            <span className="text-sm font-semibold text-ink/75">
              {loading || refreshing ? "Hämtar tävlingar…" : error && all.length === 0 ? "Hämtningen misslyckades" : `${favorites.length} sparade tävlingar`}
            </span>
          </div>
        </Reveal>

        <Reveal className="am-reminder-panel mt-8">
          <PushReminderCard competitionKeys={keys} />
        </Reveal>

        {error && <CompetitionLoadError onRetry={() => void refresh()} busy={refreshing} hasData={all.length > 0} />}
        {!loading && !refreshing && !error && missing > 0 && <p className="mt-6 rounded-xl border border-ink/15 bg-white p-4 text-sm leading-relaxed text-ink/70">{missing} {missing === 1 ? "sparad post kunde" : "sparade poster kunde"} inte hittas. Dina favoritmarkeringar finns kvar i den här webbläsaren.</p>}

        {!loading && !refreshing && !error && favorites.length === 0 && (
          <Reveal className="mt-14">
            <div className="am-calendar-empty">
              <Heart className="mx-auto h-8 w-8 text-ember" />
              <h2 className="mt-4 text-xl font-medium">{count > 0 ? "Dina favoritmarkeringar finns kvar" : "Inga favoriter än"}</h2>
              <p className="mx-auto mt-3 max-w-md text-sm font-semibold leading-relaxed text-ink/75">
                {count > 0
                  ? "Vi kunde inte hitta tävlingsuppgifter för de sparade posterna. Du kan fylla på med fler tävlingar från kalendern."
                  : "Tryck på hjärtat på en tävling i kalendern så samlas den här."}
              </p>
              <Link
                to="/tavlingar"
                className="am-calendar-button am-calendar-button-primary mt-6"
              >
                Bläddra bland tävlingar <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Reveal>
        )}

        {groups.map(([month, comps]) => (
          <div key={month} className="am-calendar-group">
            <h2 className="am-calendar-month">{month}</h2>
            <div className="am-competition-list">
              {comps.map((competition) => <CompetitionCard key={competition.key} comp={competition} />)}
            </div>
          </div>
        ))}
        {earlier.length > 0 && <section className="am-calendar-group" aria-label="Tidigare och ändrade favoriter">
          <h2 className="am-calendar-month">Tidigare och ändrade tävlingar · {earlier.length}</h2>
          <p className="mb-4 text-sm leading-relaxed text-ink/65">Dina sparade poster finns kvar även när datumet har passerat eller uppgifterna inte längre visas i den aktuella kalendern.</p>
          <div className="am-competition-list">{earlier.map((competition) => <CompetitionCard key={competition.key} comp={competition} />)}</div>
        </section>}
      </section>

      <SiteFooter />
    </div>
  );
}
