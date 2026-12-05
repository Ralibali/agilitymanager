import { RefreshCw } from "lucide-react";

export function CompetitionLoadError({
  onRetry,
  busy = false,
  hasData = false,
}: {
  onRetry: () => void;
  busy?: boolean;
  hasData?: boolean;
}) {
  return (
    <div role="alert" className="my-6 flex flex-col gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-semibold">Tävlingskalendern kunde inte hämtas.</p>
        <p className="mt-1 text-sm leading-relaxed">
          {hasData
            ? "Vi visar listan från din senaste hämtning. Försök igen för att få aktuella uppgifter."
            : "Det betyder inte att tävlingarna saknas. Försök igen om en stund."}
        </p>
      </div>
      <button type="button" onClick={onRetry} disabled={busy} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-400 bg-white px-4 text-sm font-semibold disabled:opacity-50">
        <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} aria-hidden />
        {busy ? "Försöker igen…" : "Försök igen"}
      </button>
    </div>
  );
}
