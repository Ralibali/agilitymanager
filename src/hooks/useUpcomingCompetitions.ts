import { useCallback, useEffect, useRef, useState } from "react";
import { fetchUpcomingCompetitions, type UnifiedCompetition } from "@/lib/competitionData";

/** A failed refresh must never turn a working calendar into an empty one. */
export function useUpcomingCompetitions() {
  const [competitions, setCompetitions] = useState<UnifiedCompetition[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const current = ++request.current;
    setRefreshing(true);
    setError(false);
    try {
      const list = await fetchUpcomingCompetitions();
      if (current === request.current) setCompetitions(list);
    } catch {
      if (current === request.current) setError(true);
    } finally {
      if (current === request.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => { if (!cancelled) void refresh(); });
    return () => {
      cancelled = true;
      request.current += 1;
    };
  }, [refresh]);

  return { competitions, loading, refreshing, error, refresh };
}
