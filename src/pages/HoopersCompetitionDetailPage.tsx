import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { Seo } from "@/components/Seo";
import { CompetitionDetailState } from "@/components/competitions/CompetitionDetailState";
import { localIsoDate } from "@/lib/format";
import { competitionSeo } from "@/lib/competitionSeo";
import { CompetitionDetailView, type DetailFact } from "@/components/competitions/CompetitionDetailView";
import {
  HOOPERS_SELECT,
  hoopersToUnified,
  longDate,
  stripHtml,
  type HoopersCompetition,
  type UnifiedCompetition,
} from "@/lib/competitionData";

export default function HoopersCompetitionDetailPage() {
  const { id } = useParams<{ id: string; slug?: string }>();
  const [row, setRow] = useState<HoopersCompetition | null>(null);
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
          .from("hoopers_competitions")
          .select(HOOPERS_SELECT)
          .eq("competition_id", id)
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
        const comp = data as unknown as HoopersCompetition;
        setRow(comp);
        setState("ready");
        loaded = true;

        const today = localIsoDate();
        const rel = await supabase
          .from("hoopers_competitions")
          .select(HOOPERS_SELECT)
          .eq("source_active", true)
          .gte("date", today)
          .neq("competition_id", comp.competition_id)
          .order("date", { ascending: true })
          .limit(30);
        if (cancelled) return;
        setRelated(((rel.data ?? []) as unknown as HoopersCompetition[]).map(hoopersToUnified).slice(0, 3));
      } catch {
        if (!cancelled && !loaded) setState("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  const unified = useMemo(() => (row ? hoopersToUnified(row) : null), [row]);

  if (state !== "ready" || !row || !unified) {
    return <CompetitionDetailState state={state === "ready" ? "missing" : state} onRetry={() => setAttempt((value) => value + 1)} />;
  }

  const facts: DetailFact[] = [
    { label: "Arrangör", value: unified.club || "Ej angiven" },
    { label: "Plats", value: [unified.location, unified.county].filter(Boolean).join(" · ") || "Ej angiven" },
    { label: "Datum", value: unified.dateStart ? longDate(unified.dateStart) : "Ej satt" },
    { label: "Anmälan öppnar", value: row.registration_opens ? longDate(row.registration_opens) : "Ej angiven" },
    { label: "Sista anmälningsdag", value: unified.registrationCloses ? longDate(unified.registrationCloses) : "Ej angiven" },
    { label: "Pris per lopp", value: stripHtml(row.price_per_lopp) || "Ej angivet" },
    { label: "Typ", value: stripHtml(row.type) || "Ej angiven" },
    { label: "Domare", value: unified.judges.length ? unified.judges.join(", ") : "Ej publicerad" },
    { label: "Kontakt", value: [stripHtml(row.contact_person), row.contact_email].filter(Boolean).join(" · ") || "Ej angiven" },
    { label: "Sport", value: "Hoopers" },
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
        notes={stripHtml(row.extra_info) || undefined}
      />
    </>
  );
}
