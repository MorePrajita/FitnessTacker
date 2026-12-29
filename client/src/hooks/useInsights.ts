import { useCallback, useEffect, useState } from "react";
import api from "../configs/api";
import type { InsightsResponse } from "../types";
import { localDateStr } from "../utils/date";

/** Loads the Smart Coach summary for the last 7 days (computed on the server from the user's real logs). */
export function useInsights() {
  const [data, setData] = useState<InsightsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get<InsightsResponse>("/insights", { params: { to: localDateStr() } });
      setData(res.data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { data, loading, error, reload: load };
}
