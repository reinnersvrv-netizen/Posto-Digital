import { createContext, useCallback, useContext, useMemo, useState } from "react";

const defaultRange = {
  inicio: "2026-01-01",
  fim: "2026-08-31",
  combustivel: "",
  bomba: "",
  perfil: ""
};

const FilterContext = createContext(null);

export function FilterProvider({ children }) {
  const [draft, setDraft] = useState(defaultRange);
  const [applied, setApplied] = useState(defaultRange);
  const [refreshKey, setRefreshKey] = useState(0);

  const apply = useCallback(() => {
    setApplied({ ...draft });
  }, [draft]);

  const selectSlicer = useCallback((field, value) => {
    const nextVal = value == null ? "" : String(value);
    setDraft((prev) => {
      if (String(prev[field] || "") === nextVal) return prev;
      const next = { ...prev, [field]: nextVal };
      setApplied(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setDraft(defaultRange);
    setApplied(defaultRange);
  }, []);

  const refresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const value = useMemo(() => ({
    draft,
    applied,
    refreshKey,
    setDraft,
    apply,
    selectSlicer,
    clear,
    refresh
  }), [draft, applied, refreshKey, apply, selectSlicer, clear, refresh]);

  return <FilterContext.Provider value={value}>{children}</FilterContext.Provider>;
}

export function useFilters() {
  const ctx = useContext(FilterContext);
  if (!ctx) throw new Error("useFilters deve ser usado dentro de FilterProvider");
  return ctx;
}
