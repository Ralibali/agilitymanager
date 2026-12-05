import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchSavedCompetitions, type UnifiedCompetition } from "@/lib/competitionData";

/** Saved source IDs include past events and archived aliases, not just the live feed. */
export function useSavedCompetitions(keys: readonly string[]) {
  const signature = useMemo(() => JSON.stringify([...new Set(keys)].sort()), [keys]);
  const [result, setResult] = useState<{ signature: string | null; competitions: UnifiedCompetition[]; error: boolean; refreshing: boolean }>({
    signature: null, competitions: [], error: false, refreshing: false,
  });
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const current = ++request.current;
    setResult((previous) => ({ ...previous, error: false, refreshing: true }));
    try {
      const competitions = await fetchSavedCompetitions(JSON.parse(signature) as string[]);
      if (current === request.current) setResult({ signature, competitions, error: false, refreshing: false });
    } catch {
      if (current === request.current) setResult((previous) => ({ ...previous, signature, error: true, refreshing: false }));
    }
  }, [signature]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => { if (!cancelled) void refresh(); });
    return () => { cancelled = true; request.current += 1; };
  }, [refresh]);

  return {
    competitions: result.competitions,
    loading: result.signature !== signature,
    refreshing: result.refreshing,
    error: result.signature === signature && result.error,
    refresh,
  };
}
