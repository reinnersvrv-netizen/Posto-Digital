export function brl(value) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

export function compact(value, suffix = "") {
  const n = Number(value || 0);
  const formatted = n.toLocaleString("pt-BR", { maximumFractionDigits: n >= 100 ? 0 : 1 });
  return suffix ? `${formatted} ${suffix}` : formatted;
}

export function compactAxis(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  const abs = Math.abs(n);
  if (abs >= 1_000_000) {
    return `${(n / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  }
  if (abs >= 1000) {
    return `${(n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: abs >= 10_000 ? 0 : 1 })} mil`;
  }
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
}

export function shareOf(part, total) {
  const t = Number(total || 0);
  if (!t) return null;
  const pct = Math.round((Number(part || 0) / t) * 1000) / 10;
  return `${pct.toLocaleString("pt-BR")}% do período`;
}

export function liters(value) {
  return `${Number(value || 0).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} L`;
}

export function minutes(value) {
  return `${Number(value || 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} min`;
}

export function monthLabel(ym) {
  if (!ym) return "";
  const [year, month] = String(ym).split("-");
  const date = new Date(Number(year), Number(month) - 1, 1);
  const monthText = date
    .toLocaleDateString("pt-BR", { month: "short" })
    .replace(/\./g, "")
    .replace(/\s+de\s+/i, "")
    .trim();
  return `${monthText}/${String(year).slice(-2)}`;
}

export function clipLabel(value, max = 16) {
  const text = String(value ?? "").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(1, max - 1)).trim()}…`;
}

export function dayLabel(iso) {
  if (!iso) return "";
  const date = new Date(`${iso}T00:00:00`);
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

export function dateTimeLabel(value) {
  if (!value) return "—";
  const date = new Date(String(value).replace(" ", "T"));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export const CHART_COLORS = ["#2563EB", "#0EA5E9", "#16A34A", "#F59E0B", "#DC2626", "#071B3B", "#64748B"];

export function formatHora(hour) {
  if (hour == null || hour === "") return "";
  return `${String(hour).padStart(2, "0")}h`;
}

export function periodFromHour(hour) {
  const h = Number(hour);
  if (!Number.isFinite(h)) return "";
  if (h <= 5) return "Madrugada";
  if (h <= 11) return "Manhã";
  if (h <= 17) return "Tarde";
  return "Noite";
}

export function hourFrom(value) {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const date = new Date(String(value).replace(" ", "T"));
  if (Number.isNaN(date.getTime())) return null;
  return date.getHours();
}

export function withPeriod(rows) {
  return (rows || []).map((row) => ({
    ...row,
    periodo: row.periodo || periodFromHour(row.hora)
  }));
}
