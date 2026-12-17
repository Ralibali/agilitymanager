import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ArrowRight, CalendarPlus, Heart, LocateFixed, MapPin, RefreshCw, Search, X } from "lucide-react";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { Reveal } from "@/components/Reveal";
import { calendarSeo } from "@/lib/competitionSeo";
import { Seo, SITE_URL } from "@/components/Seo";
import { PartnerAdCard } from "@/components/AffiliateBanner";
import { CompetitionCard } from "@/components/competitions/CompetitionCard";
import {
  registrationOpen,
  downloadIcs,
  monthLabel,
  type UnifiedCompetition,
} from "@/lib/competitionData";
import { formatDistance, sortByDistance, type GeoPoint } from "@/lib/competitionGeo";
import { COUNTIES, nearestCounty } from "@/lib/swedishCounties";
import { useFavoriteCompetitions } from "@/lib/favoriteCompetitions";
import { filterMatching, matchCompetition, sortByMatchScore, useDogProfile } from "@/lib/dogMatch";
import { useDogProfileSync } from "@/lib/dogMatchSync";
import { DogMatchPanel } from "@/components/competitions/DogMatchPanel";
import { ProfileQuickSwitch } from "@/components/competitions/ProfileQuickSwitch";
import { FriendProfilesPanel } from "@/components/competitions/FriendProfilesPanel";
import { useFriendDogProfiles } from "@/lib/dogMatchFriends";
import { useUpcomingCompetitions } from "@/hooks/useUpcomingCompetitions";
import { CompetitionLoadError } from "@/components/competitions/CompetitionLoadError";
import { CompetitionPlanningLinks } from "@/components/competitions/CompetitionPlanningLinks";
import { CompetitionSourceStatus } from "@/components/competitions/CompetitionSourceStatus";
import {
  calendarFiltersFromSearch,
  competitionCalendarPath,
  DEFAULT_FILTER_PREFS,
  sanitizeFilterPrefs,
  writeFilterPrefs,
  type CalendarFilters,
  type SportFilterPref,
} from "@/lib/competitionFilterPrefs";

import { buildIcsFeed, icsFeedCount, icsFeedFilename } from "@/lib/competitionIcsFeed";


const CompetitionMap = lazy(() =>
  import("@/components/competitions/CompetitionMap").then((m) => ({ default: m.CompetitionMap })),
);



export default function CompetitionsPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const filters = useMemo(() => calendarFiltersFromSearch(searchParams), [searchParams]);
  const { sport, county, onlyOpen, query, onlyFavorites, matchOn } = filters;
  const calendarReturnTo = competitionCalendarPath(filters, searchParams);
  const { competitions: all, loading, refreshing, error, refresh } = useUpcomingCompetitions();
  const [geoState, setGeoState] = useState<"idle" | "locating" | "denied">("idle");
  const [userPos, setUserPos] = useState<GeoPoint | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortMode, setSortMode] = useState<"datum" | "match">("datum");

  const updateFilters = (patch: Partial<CalendarFilters>) => {
    // A position lookup can finish after the visitor changed another filter or left.
    if (window.location.pathname.replace(/\/$/, "") !== "/tavlingar") return;
    const params = new URLSearchParams(window.location.search);
    const next = { ...calendarFiltersFromSearch(params), ...patch };
    if (Object.keys(patch).some((key) => key !== "query")) {
      writeFilterPrefs(sanitizeFilterPrefs(next));
    }
    navigate(competitionCalendarPath(next, params), { replace: true, preventScrollReset: true });
  };

  const {
    profile: dogProfile,
    profiles: dogProfiles,
    activeId: dogProfileId,
    update: updateDogProfile,
    select: selectDogProfile,
    add: addDogProfile,
    duplicate: duplicateDogProfile,
    remove: removeDogProfile,
    importProfile: importDogProfile,
    canAdd: canAddDogProfile,
    storageError: dogStorageError,
    retrySave: retrySaveDogProfile,
  } = useDogProfile();

  const {
    state: friendsState,
    owners: friendOwners,
    updateFriendProfile,
    refresh: refreshFriendProfiles,
  } = useFriendDogProfiles();

  const { state: syncState } = useDogProfileSync();


  const { keys: favoriteKeys, count: favoriteCount } = useFavoriteCompetitions();

  const locateMe = () => {
    if (!navigator.geolocation) {
      setGeoState("denied");
      return;
    }
    setGeoState("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        updateFilters({ county: nearestCounty(pos.coords.latitude, pos.coords.longitude).name });
        setGeoState("idle");
      },
      () => setGeoState("denied"),
      { timeout: 8000 },
    );
  };



  const counties = useMemo(
    () => [...new Set([...(all.map((c) => c.county).filter(Boolean) as string[]), ...(county === "alla" ? [] : [county])])].sort((a, b) => a.localeCompare(b, "sv")),
    [all, county],
  );

  const activeFilters = [
    ...(sport !== "alla" ? [{ label: sport === "agility" ? "Agility" : "Hoopers", clear: () => updateFilters({ sport: "alla" }) }] : []),
    ...(county !== "alla" ? [{ label: county, clear: () => updateFilters({ county: "alla" }) }] : []),
    ...(onlyOpen ? [{ label: "Öppen anmälan", clear: () => updateFilters({ onlyOpen: false }) }] : []),
    ...(onlyFavorites ? [{ label: "Bara favoriter", clear: () => updateFilters({ onlyFavorites: false }) }] : []),
    ...(matchOn ? [{ label: `Matchar ${dogProfile.name || "din hund"}`, clear: () => updateFilters({ matchOn: false }) }] : []),
    ...(query.trim() ? [{ label: `Sökning: ${query.trim()}`, clear: () => updateFilters({ query: "" }) }] : []),
  ];
  const clearFilters = () => {
    updateFilters({ ...DEFAULT_FILTER_PREFS, query: "" });
    setSortMode("datum");
    setUserPos(null);
  };

  /** Urval utan matchningsfiltret – bas för alla live-räknare. */
  const base = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((c) => {
      if (county !== "alla" && c.county !== county) return false;
      if (onlyFavorites && !favoriteKeys.includes(c.key)) return false;
      if (onlyOpen && !registrationOpen(c)) return false;
      if (q) {
        const hay = `${c.name} ${c.club} ${c.location} ${c.county ?? ""} ${c.judges.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [all, county, onlyOpen, query, onlyFavorites, favoriteKeys]);

  const filtered = useMemo(
    () =>
      base.filter((c) => {
        if (sport !== "alla" && c.sport !== sport) return false;
        if (matchOn && !matchCompetition(c, dogProfile).matches) return false;
        return true;
      }),
    [base, sport, matchOn, dogProfile],
  );

  const matchCount = useMemo(() => filterMatching(base, dogProfile).length, [base, dogProfile]);

  /** Antal matchande tävlingar per sparad profil inom nuvarande filter. */
  const profileCounts = useMemo(() => {
    const map: Record<string, number> = {};
    dogProfiles.forEach((p) => {
      map[p.id] = filterMatching(base, p).length;
    });
    return map;
  }, [base, dogProfiles]);


  /** Tävlingar som hamnar i iCal-filen: matchande inom nuvarande filter. */
  const icsList = useMemo(
    () => filtered,
    [filtered],
  );
  const icsCount = useMemo(() => icsFeedCount(icsList), [icsList]);

  /** Laddar ner de filtrerade tävlingarna som en iCal-fil till mobilkalendern. */
  const exportIcsFeed = () => {
    if (icsList.length === 0) return;
    downloadIcs(
      icsFeedFilename(matchOn ? dogProfile.name : "tavlingar"),
      buildIcsFeed(icsList, {
        calendarName: matchOn ? `AgilityManager – tävlingar för ${dogProfile.name.trim() || "din hund"}` : "AgilityManager – valda tävlingar",
        siteUrl: SITE_URL,
      }),
    );
  };

  /** Aktiverar matchning för en profil och sätter sportfiltret därefter. */
  const activateProfile = (id: string) => {
    const next = dogProfiles.find((p) => p.id === id);
    selectDogProfile(id);
    updateFilters({ matchOn: true, sport: next?.sport ?? sport });
  };


  /** Tävlingar sorterade efter matchstyrka mot aktiv hundprofil. */
  const ranked = useMemo(() => sortByMatchScore(filtered, dogProfile), [filtered, dogProfile]);

  const groups = useMemo(() => {
    const byMonth = new Map<string, UnifiedCompetition[]>();
    filtered.forEach((c) => {
      const key = monthLabel(c.dateStart);
      byMonth.set(key, [...(byMonth.get(key) ?? []), c]);
    });
    return [...byMonth.entries()];
  }, [filtered]);

  /** Tävlingar i det filtrerade urvalet med koordinat, närmast först. */
  const nearby = useMemo(
    () => (userPos ? sortByDistance(filtered, userPos) : []),
    [filtered, userPos],
  );


  const openCount = useMemo(
    () => all.filter((c) => registrationOpen(c)).length,
    [all],
  );

  return (
    <div className="am-calendar-page min-h-screen bg-paper text-ink">
      <Seo
        {...calendarSeo(new Date(), all)}
      />
      <SiteNav />
      <main className="am-calendar-workspace">
        <header className="am-calendar-header">
          <div>
            <h1>Tävlingskalender</h1>
            <p className="am-calendar-subtitle">Hitta er nästa start. Agility och hoopers över hela Sverige, med datum, klasser och anmälan på ett ställe.</p>
          </div>
          <div className="am-calendar-segmented" role="group" aria-label="Visa alla eller sparade tävlingar">
            <button type="button" aria-pressed={!onlyFavorites} onClick={() => updateFilters({ onlyFavorites: false })}>Alla tävlingar</button>
            <button type="button" aria-pressed={onlyFavorites} onClick={() => updateFilters({ onlyFavorites: true })}>Sparade ({favoriteCount})</button>
          </div>
        </header>

        <div className="am-calendar-filterbar">
          <label className="am-calendar-search"><Search aria-hidden /><input type="search" aria-label="Sök tävling, klubb, ort eller domare" value={query} onChange={(event) => updateFilters({ query: event.target.value })} placeholder="Sök tävling, klubb eller ort…" /></label>
          <select className="am-calendar-select" value={county} onChange={(event) => updateFilters({ county: event.target.value })} aria-label="Filtrera på län">
            <option value="alla">Alla län</option>
            {counties.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
          <div className="am-calendar-pills" role="group" aria-label="Filtrera på sport">
            {(["alla", "agility", "hoopers"] as SportFilterPref[]).map((value) => <button key={value} type="button" className="am-calendar-pill" aria-pressed={sport === value} onClick={() => updateFilters({ sport: value })}>{value === "alla" ? "Alla sporter" : value === "agility" ? "Agility" : "Hoopers"}</button>)}
          </div>
          <button type="button" onClick={() => setFiltersOpen(true)} className="am-calendar-button">Fler filter{activeFilters.length > 0 ? ` (${activeFilters.length})` : ""}</button>
        </div>
        {activeFilters.length > 0 && (
          <div className="am-calendar-active-filters" aria-label="Aktiva filter">
            {activeFilters.map((filter) => (
              <button key={filter.label} type="button" onClick={filter.clear} aria-label={`Ta bort filter: ${filter.label}`} className="inline-flex max-w-full items-center gap-2 rounded-full bg-forest/10 px-3 py-1 text-xs font-medium text-forest">
                <span className="truncate">{filter.label}</span><X className="h-3.5 w-3.5 shrink-0" aria-hidden />
              </button>
            ))}
            <button type="button" onClick={clearFilters} className="px-2 text-xs font-medium underline underline-offset-4">Rensa alla filter</button>
          </div>
        )}
        <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
          <SheetContent className="am-calendar-sheet w-full overflow-y-auto text-ink sm:max-w-2xl">
            <SheetHeader><SheetTitle className="text-2xl font-medium">Filter och hundmatchning</SheetTitle><SheetDescription>Listan visas utan hundfilter tills du aktiverar matchning. Välj hundens klass och storlek innan du slår på filtret.</SheetDescription></SheetHeader>
            <div className="mt-6">        <div className="mb-8">
          <DogMatchPanel
            profile={dogProfile}
            profiles={dogProfiles}
            activeId={dogProfileId}
            onSelect={(id) => {
              selectDogProfile(id);
              const next = dogProfiles.find((p) => p.id === id);
              if (matchOn && next) updateFilters({ sport: next.sport });
            }}
            onAdd={addDogProfile}
            onDuplicate={duplicateDogProfile}
            onRemove={removeDogProfile}
            canAdd={canAddDogProfile}
            onChange={updateDogProfile}
            active={matchOn}
            onToggle={(next) => {
              updateFilters({ matchOn: next, sport: next ? dogProfile.sport : sport });
            }}
            matchCount={matchCount}
            loading={loading && all.length === 0}
            storageError={dogStorageError}
            onRetrySave={retrySaveDogProfile}
          />
          {!dogStorageError && <p className="mt-2 text-xs text-muted-foreground">
            {syncState === "synced"
              ? "Dina matchningsprofiler är sparade på ditt konto och följer med till andra enheter."
              : syncState === "syncing"
                ? "Synkar dina matchningsprofiler med ditt konto …"
                : syncState === "account-conflict"
                  ? "Hundprofilerna på den här enheten hör till ett annat konto. De behålls här och laddas inte upp till det nya kontot. Logga in med det tidigare kontot för att synka dem."
                : syncState === "error"
                  ? "Kunde inte synka profilerna just nu. Dina lokala profiler behålls på den här enheten."
                  : "Profilerna sparas i den här webbläsaren. Logga in för att synka dem mellan enheter."}
          </p>}
        </div>


        <div className="mb-6">
          <ProfileQuickSwitch
            profiles={dogProfiles}
            activeId={dogProfileId}
            active={matchOn}
            counts={profileCounts}
            onActivate={activateProfile}
            onDuplicate={duplicateDogProfile}
            onRemove={removeDogProfile}
            onAdd={addDogProfile}
            canAdd={canAddDogProfile}

            onClear={() => {
              updateFilters({ matchOn: false, sport: "alla" });
            }}
            loading={loading && all.length === 0}
          />
        </div>

        <div className="mb-6">
          <FriendProfilesPanel
            state={friendsState}
            owners={friendOwners}
            countFor={(p) => filterMatching(base, p).length}
            onUse={(p) => {
              importDogProfile({ ...p, name: p.name.trim() ? `${p.name} (delad)` : "" });
              updateFilters({ matchOn: true, sport: p.sport });
            }}
            onEdit={updateFriendProfile}
            onRefresh={refreshFriendProfiles}
          />
        </div>

        <div>

          <div className="flex flex-wrap items-center gap-2">
            {(["alla", "agility", "hoopers"] as SportFilterPref[]).map((f) => (
              <button
                key={f}
                onClick={() => updateFilters({ sport: f })}
                aria-pressed={sport === f}
                className={`rounded-full border-2 px-5 py-2.5 text-sm font-bold capitalize transition-all ${
                  sport === f
                    ? "border-ink bg-ink text-paper shadow-hard-sm"
                    : "border-ink/15 bg-paper text-ink/75 hover:border-ink"
                }`}
              >
                {f === "alla" ? "Alla sporter" : f}
              </button>
            ))}

            <div className="inline-flex overflow-hidden rounded-full border-2 border-ink/15">
              {(["datum", "match"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setSortMode(m)}
                  aria-pressed={sortMode === m}
                  className={`px-4 py-2.5 text-sm font-bold transition-colors ${
                    sortMode === m ? "bg-ink text-paper" : "bg-paper text-ink/75 hover:text-ink"
                  }`}
                >
                  {m === "datum" ? "Datum" : "Matchstyrka"}
                </button>
              ))}
            </div>

            <button
              onClick={() => updateFilters({ onlyOpen: !onlyOpen })}
              aria-pressed={onlyOpen}
              className={`rounded-full border-2 px-5 py-2.5 text-sm font-bold transition-all ${
                onlyOpen
                  ? "border-ink bg-forest text-paper shadow-hard-sm"
                  : "border-ink/15 bg-paper text-ink/75 hover:border-ink"
              }`}
            >
              Bara öppen anmälan
            </button>

            <select
              value={county}
              onChange={(e) => updateFilters({ county: e.target.value })}
              className="rounded-full border-2 border-ink/15 bg-paper px-5 py-2.5 text-sm font-bold text-ink/70 transition-colors hover:border-ink focus:border-ink focus:outline-none"
              aria-label="Filtrera på län"
            >
              <option value="alla">Hela Sverige</option>
              {counties.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              onClick={() => updateFilters({ onlyFavorites: !onlyFavorites })}
              aria-pressed={onlyFavorites}
              className={`inline-flex items-center gap-2 rounded-full border-2 px-5 py-2.5 text-sm font-bold transition-all ${
                onlyFavorites
                  ? "border-ink bg-ember text-paper shadow-hard-sm"
                  : "border-ink/15 bg-paper text-ink/75 hover:border-ink"
              }`}
            >
              <Heart className={`h-4 w-4 ${onlyFavorites ? "fill-current" : ""}`} />
              Mina favoriter{favoriteCount > 0 ? ` (${favoriteCount})` : ""}
            </button>

            <Link
              to="/tavlingar/favoriter"
              className="inline-flex items-center gap-2 rounded-full border-2 border-ink/15 px-5 py-2.5 text-sm font-bold text-ink/75 transition-colors hover:border-ink hover:text-ink"
            >
              Öppna favoritlistan <ArrowRight className="h-4 w-4" />
            </Link>

            <button
              onClick={locateMe}
              disabled={geoState === "locating"}
              className="inline-flex items-center gap-2 rounded-full border-2 border-ink/15 px-5 py-2.5 text-sm font-bold text-ink/70 transition-colors hover:border-ink hover:text-ink"
            >
              <LocateFixed className="h-4 w-4" />
              {geoState === "locating" ? "Söker position…" : "Nära dig"}
            </button>


          </div>

</div></div>
            <div className="am-calendar-sheet-footer"><button type="button" onClick={() => setFiltersOpen(false)} className="am-calendar-button am-calendar-button-primary">Visa {filtered.length} tävlingar</button></div>
          </SheetContent>
        </Sheet>
        <div className="am-calendar-tools">
          <p aria-live="polite" className="am-calendar-count">
            {(loading || refreshing) && all.length === 0
              ? "Hämtar tävlingar…"
              : error && all.length === 0 ? "Hämtningen misslyckades"
                : <><strong>{filtered.length}</strong> av {all.length} kommande tävlingar · {openCount} med öppen anmälan</>}
            {refreshing && all.length > 0 && " · uppdaterar…"}
            {geoState === "denied" && " · välj län manuellt, din position kunde inte hämtas"}
          </p>
          <div className="am-calendar-actions">
            <button type="button" onClick={() => void refresh()} disabled={loading || refreshing} className="am-calendar-button"><RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} aria-hidden />Uppdatera listan</button>
            <button type="button" onClick={() => setFiltersOpen(true)} className="am-calendar-button">{matchOn ? `Matchar ${dogProfile.name || "din hund"}` : "Matcha min hund"}</button>
            <button type="button" onClick={exportIcsFeed} disabled={icsCount === 0} className="am-calendar-button am-calendar-button-primary"><CalendarPlus className="h-4 w-4" aria-hidden />Lägg i kalendern</button>
          </div>
        </div>
        {(loading || refreshing) && all.length === 0 && <div className="am-calendar-loading" aria-hidden><div /><div /><div /></div>}
        {!loading && <CompetitionSourceStatus competitions={all} />}
        {error && <CompetitionLoadError onRetry={() => void refresh()} busy={refreshing} hasData={all.length > 0} />}

        {userPos && nearby.length > 0 && (
          <Reveal className="mt-10">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="text-2xl font-medium tracking-tight">Nära dig</h2>
              <p className="text-sm font-semibold text-ink/75">
                {nearby.length} tävlingar på kartan · närmast {formatDistance(nearby[0].distanceKm)} bort
              </p>
            </div>
            <Suspense
              fallback={
                <div className="mt-5 h-64 animate-pulse rounded-3xl border-2 border-ink/10 bg-ink/5" />
              }
            >
              <CompetitionMap calendarReturnTo={calendarReturnTo} center={userPos} competitions={nearby.slice(0, 60)} className="mt-5" />
            </Suspense>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {nearby.slice(0, 6).map((c) => (
                <Link
                  key={c.key}
                  to={c.path}
                  state={{ calendarReturnTo }}
                  className="flex items-start gap-3 rounded-[14px] border border-ink/15 bg-white p-4 transition-colors hover:border-ink/40"
                >
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ember" />
                  <span>
                    <span className="block text-sm font-bold text-ink">{c.name}</span>
                    <span className="block text-xs font-semibold text-ink/75">
                      {c.location || c.county} · {formatDistance(c.distanceKm)}
                      {c.approximate ? " (ungefärligt)" : ""}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </Reveal>
        )}



        {!loading && !refreshing && !error && groups.length === 0 && (
          <div className="am-calendar-empty">
            <h2 className="text-xl font-semibold">{all.length === 0 ? "Inga kommande tävlingar just nu" : "Inga träffar med de här filtren"}</h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-ink/70">
            {onlyFavorites && favoriteCount === 0
              ? "Du har inga favoriter än — tryck på hjärtat på en tävling för att spara den."
              : matchOn
                ? "Inga tävlingar matchar hundens klass just nu — prova en annan klass eller stäng av matchningen."
                : all.length === 0 ? "När arrangörerna publicerar nya tävlingar kan de visas här." : "Prova ett annat län, en annan sport eller visa alla tävlingar."}
            </p>
            {activeFilters.length > 0 && <button type="button" onClick={clearFilters} className="mt-5 min-h-11 rounded-xl bg-forest px-5 text-sm font-semibold text-white">Visa alla tävlingar</button>}
          </div>
        )}


        {sortMode === "match" && ranked.length > 0 && (
          <section className="am-calendar-group" aria-label="Tävlingar efter matchstyrka">
            <h2 className="am-calendar-month">Bäst match för {dogProfile.name.trim() || "din hund"}</h2>
            <div className="am-competition-list">{ranked.map((competition) => <CompetitionCard key={competition.key} comp={competition} showMatch={matchOn} calendarReturnTo={calendarReturnTo} />)}</div>
          </section>
        )}
        {sortMode === "datum" && groups.map(([month, comps]) => (
          <section key={month} className="am-calendar-group" aria-label={month}>
            <h2 className="am-calendar-month">{month}</h2>
            <div className="am-competition-list">{comps.map((competition) => <CompetitionCard key={competition.key} comp={competition} showMatch={matchOn} calendarReturnTo={calendarReturnTo} />)}</div>
          </section>
        ))}

        <Reveal className="mt-20">
          <h2 className="text-2xl font-medium tracking-tight">Tävlingar län för län</h2>
          <p className="mt-2 text-sm font-semibold text-ink/75">
            Egen sida per län med kommande agility- och hooperstävlingar.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {COUNTIES.map((c) => (
              <Link
                key={c.slug}
                to={`/tavlingar/lan/${c.slug}`}
                className="am-calendar-pill"
              >
                {c.name}
              </Link>
            ))}
          </div>
        </Reveal>


        <CompetitionPlanningLinks />

        <PartnerAdCard className="mt-16" placement="competitions" />
      </main>
      <SiteFooter />
    </div>
  );
}
