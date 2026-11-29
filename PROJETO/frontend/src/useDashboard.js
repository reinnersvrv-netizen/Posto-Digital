import { useEffect, useRef, useState } from "react";
import { fetchDashboard } from "./api";
import { useFilters } from "./filters";

export function useDashboard(resource) {
  const { applied, refreshKey } = useFilters();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState(null);
  const hasData = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setError(null);
      if (hasData.current) setUpdating(true);
      else setLoading(true);
      try {
        const json = await fetchDashboard(resource, applied);
        if (!cancelled) {
          setData(json);
          hasData.current = true;
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Não foi possível carregar os dados. Verifique a conexão com o servidor.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setUpdating(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [resource, applied, refreshKey]);

  return { data, loading, error, updating };
}
