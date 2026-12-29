import { useCallback, useEffect, useState } from "react";
import api from "../configs/api";
import { localDateStr } from "../utils/date";

/** Fetches /reports/<path> for the user's own local "today", with loading / error / retry built in. */
export function useReport<T>(path: string, days?: number) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get<T>(`/reports/${path}`, { params: { to: localDateStr(), ...(days ? { days } : {}) } });
      setData(res.data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [path, days]);

  useEffect(() => {
    void load();
  }, [load]);

  return { data, loading, error, reload: load };
}
