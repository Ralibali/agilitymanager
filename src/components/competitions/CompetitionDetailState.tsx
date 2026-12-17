import { Link, useLocation } from "react-router";
import { calendarReturnPath } from "@/lib/competitionFilterPrefs";
import { RefreshCw } from "lucide-react";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { Seo } from "@/components/Seo";

export function CompetitionDetailState({
  state,
  onRetry,
}: {
  state: "loading" | "missing" | "error";
  onRetry: () => void;
}) {
  const calendarReturnTo = calendarReturnPath(useLocation().state);
  const title = state === "loading" ? "Hämtar tävlingen…" : state === "error" ? "Tävlingen kunde inte hämtas" : "Tävlingen hittades inte";
  return (
    <div className="min-h-screen bg-paper text-ink">
      <Seo title={`${title} | AgilityManager`} description="Tävlingsinformation för agility och hoopers." noIndex={state === "missing"} />
      <SiteNav />
      <main className="mx-auto min-h-[65vh] max-w-3xl px-4 pb-20 pt-40 text-center" aria-busy={state === "loading"}>
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">{title}</h1>
        <p className="mt-4 leading-relaxed text-ink/70" role={state === "error" ? "alert" : "status"}>
          {state === "loading" ? "Vi hämtar datum, klasser och anmälningsuppgifter."
            : state === "error" ? "Det gick inte att nå tävlingsdatan. Försök igen om en stund."
              : "Kontrollera länken eller hitta en annan tävling i kalendern."}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {state === "error" && <button type="button" onClick={onRetry} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-forest px-5 py-3 text-sm font-semibold text-white"><RefreshCw className="h-4 w-4" aria-hidden /> Försök igen</button>}
          <Link to={calendarReturnTo} className="inline-flex min-h-11 items-center rounded-xl border border-ink/15 bg-white px-5 py-3 text-sm font-semibold">Till tävlingskalendern</Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
