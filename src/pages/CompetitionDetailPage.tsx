import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { Seo } from "@/components/Seo";
import { CompetitionDetailState } from "@/components/competitions/CompetitionDetailState";
import { localIsoDate } from "@/lib/format";
import { competitionSeo } from "@/lib/competitionSeo";
import { CompetitionDetailView, type DetailFact } from "@/components/competitions/CompetitionDetailView";
import {
  AGILITY_SELECT,
  agilityToUnified,
  dateRange,
  longDate,
  stripHtml,
  type AgilityCompetition,
  type UnifiedCompetition,
} from "@/lib/competitionData";

export default function CompetitionDetailPage() {
  const { id } = useParams<{ id: string; slug?: string }>();
  const [row, setRow] = useState<AgilityCompetition | null>(null);
  const [related, setRelated] = useState<UnifiedCompetition[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) { setState(id ? "loading" : "missing"); setRelated([]); }
    });
    if (!id) return () => { cancelled = true; };
    let loaded = false;
    (async () => {
      try {
        const { data, error } = await supabase
          .from("competitions")
          .select(AGILITY_SELECT)
          .eq("id", id)
          .maybeSingle();
        if (cancelled) return;
        if (error) {
          setState("error");
          return;
        }
        if (!data) {
          setState("missing");
          return;
        }
        const comp = data as unknown as AgilityCompetition;
        setRow(comp);
        setState("ready");
        loaded = true;

        const today = localIsoDate();
        const rel = await supabase
          .from("competitions")
          .select(AGILITY_SELECT)
          .eq("source_active", true)
          .gte("date_start", today)
          .neq("id", comp.id)
          .order("date_start", { ascending: true })
          .limit(60);
        if (cancelled) return;
        const all = ((rel.data ?? []) as unknown as AgilityCompetition[]).map(agilityToUnified);
        const mine = agilityToUnified(comp);
        const nearby = all.filter((c) => c.county && mine.county && c.county === mine.county);
        setRelated((nearby.length ? nearby : all).slice(0, 3));
      } catch {
        if (!cancelled && !loaded) setState("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  const unified = useMemo(() => (row ? agilityToUnified(row) : null), [row]);

  if (state !== "ready" || !row || !unified) {
    return <CompetitionDetailState state={state === "ready" ? "missing" : state} onRetry={() => setAttempt((value) => value + 1)} />;
  }

  const facts: DetailFact[] = [
    { label: "Arrangör", value: unified.club || "Ej angiven" },
    { label: "Plats", value: [unified.location, unified.county].filter(Boolean).join(" · ") || "Ej angiven" },
    { label: "Datum", value: dateRange(unified.dateStart, unified.dateEnd) },
    { label: "Sista anmälningsdag", value: unified.registrationCloses ? longDate(unified.registrationCloses) : "Ej angiven" },
    { label: "Inomhus / utomhus", value: stripHtml(row.indoor_outdoor) || "Ej angivet" },
    { label: "Status", value: row.status || "Ej angiven" },
    { label: "Domare", value: unified.judges.length ? unified.judges.join(", ") : "Ej publicerad" },
    { label: "Sport", value: "Agility" },
  ];

  const seo = competitionSeo(unified);

  return (
    <>
      <Seo
        title={seo.title}
        description={seo.description}
        canonicalPath={seo.canonicalPath}
        jsonLd={unified.sourceActive === false ? undefined : seo.jsonLd}
        noIndex={unified.sourceActive === false}
      />
      <CompetitionDetailView
        comp={unified}
        facts={facts}
        updatedAt={row.fetched_at}
        related={related}
      />
    </>
  );
}
