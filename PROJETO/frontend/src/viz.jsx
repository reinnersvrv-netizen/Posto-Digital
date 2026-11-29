import { useCallback, useState } from "react";
import { X } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Sector,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { CHART_COLORS, clipLabel, compactAxis, dayLabel, hourFrom, monthLabel, periodFromHour } from "./format";

export const tooltipProps = {
  contentStyle: { fontSize: 12, borderRadius: 8, border: "1px solid #e2e8f0" },
  cursor: { fill: "rgba(37, 99, 235, 0.08)" }
};

const AXIS_TICK = { fontSize: 11, fill: "#64748b" };
const LEGEND_STYLE = { fontSize: 12, color: "#475569", paddingTop: 4 };

function categoryLabels(rows, key, formatLabel) {
  return (rows || []).map((row) => {
    const raw = row?.[key];
    return String(formatLabel ? formatLabel(raw) : raw ?? "");
  });
}

function longestLen(labels) {
  return labels.reduce((max, text) => Math.max(max, text.length), 0);
}

function yCategoryWidth(rows, key, formatLabel) {
  const len = Math.min(24, Math.max(4, longestLen(categoryLabels(rows, key, formatLabel))));
  return Math.min(176, Math.max(80, Math.round(len * 7.8) + 20));
}

function xCategoryProps(rows, key, formatLabel) {
  const labels = categoryLabels(rows, key, formatLabel);
  const n = labels.length;
  const maxLen = longestLen(labels);
  const dense = n > 10;
  const angled = !dense && maxLen > 8 && n > 3;
  return {
    interval: dense ? "preserveStartEnd" : 0,
    minTickGap: dense ? 20 : 8,
    angle: angled ? -35 : 0,
    textAnchor: angled ? "end" : "middle",
    height: dense ? 32 : angled ? 58 : 30,
    tickFormatter: (value) => clipLabel(formatLabel ? formatLabel(value) : value, angled ? 18 : 12)
  };
}

export function valueFromChartEvent(event, key) {
  if (event == null) return null;
  if (typeof event === "string" || typeof event === "number") return event;
  if (Array.isArray(event)) return valueFromChartEvent(event[0], key);
  const payload = event.activePayload?.[0]?.payload || event.payload || event;
  if (payload && typeof payload === "object") {
    if (key && payload[key] != null && payload[key] !== "") return payload[key];
    if (payload.name != null && typeof payload.name === "string") return payload.name;
  }
  if (event.activeLabel != null) return event.activeLabel;
  if (typeof event.name === "string") return event.name;
  if (typeof event.value === "string" || typeof event.value === "number") return event.value;
  return null;
}

function pctOf(part, total) {
  const base = Math.abs(Number(total || 0));
  if (!base) return 0;
  return Math.round((Math.abs(Number(part || 0)) / base) * 1000) / 10;
}

function pctText(part, total) {
  return `${pctOf(part, total).toLocaleString("pt-BR")}%`;
}

export function PbiTooltip({ active, payload, label, labelFormatter, valueFormatter, totalBase }) {
  if (!active || !payload?.length) return null;
  const visible = payload.filter((p) => p.value != null && p.name !== "resto");
  if (!visible.length) return null;
  const title = labelFormatter ? labelFormatter(label) : (label ?? visible[0]?.name);
  const fallbackTotal = visible.reduce((s, p) => s + Math.abs(Number(p.value || 0)), 0);
  const base = Number(totalBase) > 0 ? Number(totalBase) : fallbackTotal;
  const alwaysPct = Number(totalBase) > 0 || visible.some((p) => p.percent != null);
  return (
    <div className="pbi-tooltip">
      {title ? <strong>{title}</strong> : null}
      {visible.map((p) => {
        const raw = Number(p.value || 0);
        const pct = p.percent != null && !(Number(totalBase) > 0)
          ? Math.round(Number(p.percent) * 1000) / 10
          : pctOf(raw, base);
        const shown = valueFormatter ? valueFormatter(raw, p.name) : raw;
        const showPct = alwaysPct || visible.length > 1;
        return (
          <div className="pbi-tooltip-row" key={p.dataKey || p.name}>
            <i style={{ background: p.color || p.fill }} />
            <span>{p.name}</span>
            <b>{shown}</b>
            {showPct ? <em>{pct.toLocaleString("pt-BR")}%</em> : null}
          </div>
        );
      })}
    </div>
  );
}

export function ChartGrid() {
  return <CartesianGrid vertical={false} stroke="#eef2f6" />;
}

export function useViz() {
  const [sel, setSel] = useState(null);

  const toggle = useCallback((key, value) => {
    if (value === undefined || value === null || value === "") return;
    setSel((prev) => {
      const off = prev && prev.key === key && String(prev.value) === String(value);
      return off ? null : { key, value };
    });
  }, []);

  const clear = useCallback(() => setSel(null), []);

  const pick = useCallback((key) => (event) => {
    toggle(key, valueFromChartEvent(event, key));
  }, [toggle]);

  const isSelected = useCallback((key, value) => (
    Boolean(sel && sel.key === key && String(sel.value) === String(value))
  ), [sel]);

  const dim = useCallback((key, value, row) => {
    if (!sel) return 1;
    const related = relatedValue(row, sel);
    if (related != null) return String(related) === String(sel.value) ? 1 : 0.28;
    if (sel.key !== key) return 1;
    return isSelected(key, value) ? 1 : 0.28;
  }, [sel, isSelected]);

  return { sel, toggle, clear, pick, dim, isSelected };
}

export function relatedValue(row, sel) {
  if (!sel || !row) return null;
  if (row[sel.key] != null && row[sel.key] !== "") return row[sel.key];
  if (sel.key === "periodo") {
    const hour = row.hora ?? hourFrom(row.data_hora);
    if (hour != null) return periodFromHour(hour);
  }
  if (sel.key === "hora") {
    const hour = hourFrom(row.data_hora);
    if (hour != null) return hour;
  }
  if (sel.key === "mes") {
    const raw = String(row.mes || row.data || row.data_hora || "");
    if (raw.length >= 7) return raw.slice(0, 7);
  }
  if (sel.key === "data" || sel.key === "dia") {
    const raw = String(row.data || row.data_hora || row.dia || "");
    if (raw) return sel.key === "dia" ? (row.dia || raw) : raw.slice(0, 10);
  }
  if (sel.key === "name" && row.nome) return row.nome;
  return null;
}

export function labelForKey(key) {
  const map = {
    mes: "Mês",
    dia: "Dia",
    tipo: "Tipo",
    categoria: "Categoria",
    origem: "Origem",
    combustivel: "Combustível",
    perfil: "Perfil",
    bomba: "Bomba",
    hora: "Hora",
    status: "Status",
    gravidade: "Gravidade",
    local: "Local",
    nome: "Cliente",
    name: "Item",
    pagamento: "Pagamento",
    periodo: "Período",
    data: "Dia"
  };
  return map[key] || key;
}

export function formatSelValue(sel) {
  if (!sel) return "";
  if (sel.key === "mes") return monthLabel(sel.value);
  if (sel.key === "dia" || sel.key === "data") return dayLabel(sel.value);
  return String(sel.value);
}

export function seriesTotal(rows, valueKey) {
  return (rows || []).reduce((sum, row) => sum + Math.abs(Number(row[valueKey] || 0)), 0);
}

export function chartShare(rows, categoryKey, valueKey, viz) {
  if (!viz?.sel || viz.sel.key !== categoryKey || !rows?.length) return null;
  const total = seriesTotal(rows, valueKey);
  if (!(total > 0)) return null;
  const row = rows.find((item) => String(item[categoryKey]) === String(viz.sel.value));
  if (!row) return null;
  return {
    label: formatSelValue(viz.sel),
    value: Number(row[valueKey] || 0),
    total
  };
}

function ChartShareBadge({ share }) {
  if (!share || !(Number(share.total) > 0)) return null;
  return (
    <div className="chart-share-bar">
      <span>{share.label || "Seleção"}</span>
      <strong>{pctText(share.value, share.total)}</strong>
    </div>
  );
}

export function ChartPlot({ share, children }) {
  return (
    <div className="chart-plot">
      <ChartShareBadge share={share} />
      <div className="chart-plot-body">{children}</div>
    </div>
  );
}

export function VizFilter({ viz }) {
  if (!viz.sel) return null;
  return (
    <div className="viz-filter">
      <span className="viz-filter-kicker">Filtro do visual</span>
      <span className="filter-pill">
        <em>{labelForKey(viz.sel.key)}</em>
        <strong>{formatSelValue(viz.sel)}</strong>
        <button type="button" aria-label="Remover filtro" onClick={viz.clear}>
          <X size={12} />
        </button>
      </span>
    </div>
  );
}

export function SlicerBar({ viz, groups }) {
  const visible = (groups || []).filter((group) => (group.values || []).length > 0);
  if (!visible.length) return null;
  return (
    <div className="slicer-bar">
      {visible.map((group) => (
        <div className="slicer-group" key={group.key}>
          <span>{group.label}</span>
          {group.values.map((value) => (
            <button
              key={`${group.key}-${value}`}
              type="button"
              className={`slicer-chip ${viz.isSelected(group.key, value) ? "active" : ""}`}
              onClick={() => viz.toggle(group.key, value)}
            >
              {group.format ? group.format(value) : value}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

function piePctLabel(share) {
  return `${(Math.round(share * 1000) / 10).toLocaleString("pt-BR")}%`;
}

function makePieLabel(totalBase, rows, valueKey) {
  const outsideIndexes = (rows || []).reduce((list, row, index) => {
    const share = Number(totalBase) > 0 ? Math.abs(Number(row[valueKey] || 0)) / Number(totalBase) : 0;
    if (share > 0 && share < 0.5) list.push(index);
    return list;
  }, []);

  return function pieLabel({
    percent, value, cx, cy, midAngle, innerRadius, outerRadius, fill, index, payload
  }) {
    const share = Number(totalBase) > 0
      ? Math.abs(Number(value || 0)) / Number(totalBase)
      : Number(percent || 0);
    if (!share || share >= 0.5) return null;

    const pct = piePctLabel(share);
    const rad = (-midAngle * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const pos = Math.max(0, outsideIndexes.indexOf(index));
    const fan = (pos - (outsideIndexes.length - 1) / 2) * 16;
    const side = cos >= 0 ? 1 : -1;
    const sx = cx + (outerRadius + 2) * cos;
    const sy = cy + (outerRadius + 2) * sin;
    const mx = cx + (outerRadius + 14) * side;
    const my = cy + fan;
    const ex = mx + 10 * side;
    const ey = my;
    const color = fill || payload?.fill || "#64748b";
    return (
      <g>
        <path d={`M${sx},${sy}L${mx},${my}L${ex},${ey}`} stroke={color} fill="none" strokeWidth={1} />
        <text
          x={ex + 4 * side}
          y={ey}
          textAnchor={side > 0 ? "start" : "end"}
          dominantBaseline="central"
          fontSize={11}
          fontWeight={700}
          fill="#0f172a"
          stroke="#fff"
          strokeWidth={3}
          paintOrder="stroke"
        >
          {pct}
        </text>
      </g>
    );
  };
}

function ActiveSlice(props) {
  const {
    cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill
  } = props;
  return (
    <Sector
      cx={cx}
      cy={cy}
      innerRadius={innerRadius}
      outerRadius={outerRadius + 8}
      startAngle={startAngle}
      endAngle={endAngle}
      fill={fill}
    />
  );
}

export function InteractiveBarChart({
  data,
  categoryKey,
  valueKey,
  color = "#2563EB",
  viz,
  formatValue,
  formatLabel,
  layout,
  name = "Valor"
}) {
  const rows = data || [];
  const vertical = layout === "vertical";
  const xProps = xCategoryProps(rows, categoryKey, formatLabel);
  const barTotal = seriesTotal(rows, valueKey);
  const selectedShare = chartShare(rows, categoryKey, valueKey, viz);
  return (
    <ChartPlot share={selectedShare}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={rows}
          layout={vertical ? "vertical" : "horizontal"}
          margin={vertical ? { left: 8, right: 16, top: 8, bottom: 8 } : { left: 8, right: 12, top: 8, bottom: 4 }}
          barCategoryGap="28%"
        >
          <ChartGrid />
          {vertical ? (
            <XAxis type="number" tick={AXIS_TICK} tickLine={false} axisLine={false} tickFormatter={compactAxis} />
          ) : (
            <XAxis
              dataKey={categoryKey}
              tick={{ ...AXIS_TICK, textAnchor: xProps.textAnchor }}
              tickLine={false}
              axisLine={false}
              interval={xProps.interval}
              minTickGap={xProps.minTickGap}
              angle={xProps.angle}
              height={xProps.height}
              tickFormatter={xProps.tickFormatter}
            />
          )}
          {vertical ? (
            <YAxis
              type="category"
              dataKey={categoryKey}
              width={yCategoryWidth(rows, categoryKey, formatLabel)}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value) => clipLabel(formatLabel ? formatLabel(value) : value, 24)}
              interval={0}
            />
          ) : (
            <YAxis width={48} tick={AXIS_TICK} tickLine={false} axisLine={false} tickFormatter={compactAxis} />
          )}
          <Tooltip
            cursor={{ fill: "rgba(37,99,235,0.08)" }}
            content={<PbiTooltip labelFormatter={formatLabel} valueFormatter={formatValue} totalBase={barTotal} />}
          />
          <Bar
            dataKey={valueKey}
            name={name}
            radius={vertical ? [0, 6, 6, 0] : [6, 6, 0, 0]}
            cursor="pointer"
            maxBarSize={42}
          >
            {rows.map((row) => (
              <Cell
                key={String(row[categoryKey])}
                fill={color}
                fillOpacity={viz.dim(categoryKey, row[categoryKey], row)}
                cursor="pointer"
                onClick={() => viz.toggle(categoryKey, row[categoryKey])}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartPlot>
  );
}

export function HighlightBarChart({
  full,
  filtered,
  categoryKey,
  valueKey,
  color = "#2563EB",
  viz,
  formatValue,
  formatLabel,
  name = "Seleção",
  layout
}) {
  const hasSel = Boolean(viz.sel);
  const filtMap = new Map((filtered || []).map((r) => [String(r[categoryKey]), Number(r[valueKey] || 0)]));
  const rows = (full || []).map((r) => {
    const total = Number(r[valueKey] || 0);
    const selected = hasSel ? (filtMap.get(String(r[categoryKey])) || 0) : total;
    return {
      ...r,
      selecao: selected,
      resto: Math.max(0, total - selected)
    };
  });
  const vertical = layout === "vertical";
  const xProps = xCategoryProps(rows, categoryKey, formatLabel);
  const barTotal = seriesTotal(full, valueKey);
  const selectedShare = viz.sel?.key === categoryKey
    ? chartShare(full, categoryKey, valueKey, viz)
    : (hasSel ? { label: formatSelValue(viz.sel), value: seriesTotal(filtered, valueKey), total: barTotal } : null);

  return (
    <ChartPlot share={selectedShare}>
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={rows}
        layout={vertical ? "vertical" : "horizontal"}
        margin={vertical ? { left: 8, right: 16, top: 8, bottom: 8 } : { left: 8, right: 12, top: 8, bottom: 4 }}
        barCategoryGap="28%"
      >
        <ChartGrid />
        {vertical ? (
          <XAxis type="number" tick={AXIS_TICK} tickLine={false} axisLine={false} tickFormatter={compactAxis} />
        ) : (
          <XAxis
            dataKey={categoryKey}
            tick={{ ...AXIS_TICK, textAnchor: xProps.textAnchor }}
            tickLine={false}
            axisLine={false}
            interval={xProps.interval}
            minTickGap={xProps.minTickGap}
            angle={xProps.angle}
            height={xProps.height}
            tickFormatter={xProps.tickFormatter}
          />
        )}
        {vertical ? (
          <YAxis
            type="category"
            dataKey={categoryKey}
            width={yCategoryWidth(rows, categoryKey, formatLabel)}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value) => clipLabel(formatLabel ? formatLabel(value) : value, 24)}
            interval={0}
          />
        ) : (
          <YAxis width={48} tick={AXIS_TICK} tickLine={false} axisLine={false} tickFormatter={compactAxis} />
        )}
        <Tooltip
          cursor={{ fill: "rgba(37,99,235,0.08)" }}
          content={<PbiTooltip labelFormatter={formatLabel} valueFormatter={formatValue} totalBase={barTotal} />}
        />
        <Bar dataKey="selecao" name={name} stackId="hl" fill={color} cursor="pointer" maxBarSize={42} legendType="none">
          {rows.map((row) => (
            <Cell
              key={`s-${row[categoryKey]}`}
              cursor="pointer"
              onClick={() => viz.toggle(categoryKey, row[categoryKey])}
            />
          ))}
        </Bar>
        <Bar dataKey="resto" name="Contexto" stackId="hl" fill={color} fillOpacity={0.16} radius={vertical ? [0, 6, 6, 0] : [6, 6, 0, 0]} cursor="pointer" maxBarSize={42} legendType="none">
          {rows.map((row) => (
            <Cell
              key={`r-${row[categoryKey]}`}
              cursor="pointer"
              onClick={() => viz.toggle(categoryKey, row[categoryKey])}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
    </ChartPlot>
  );
}

export function InteractivePieChart({
  data,
  filtered,
  categoryKey,
  valueKey,
  viz,
  formatValue,
  share,
  colors = CHART_COLORS
}) {
  const rows = (data || []).filter((row) => Math.abs(Number(row[valueKey] || 0)) > 0);
  const pieTotal = rows.reduce((sum, row) => sum + Math.abs(Number(row[valueKey] || 0)), 0);
  const filtMap = filtered
    ? new Map(filtered.map((row) => [String(row[categoryKey]), Number(row[valueKey] || 0)]))
    : null;
  const activeIndex = viz.sel?.key === categoryKey
    ? rows.findIndex((row) => String(row[categoryKey]) === String(viz.sel.value))
    : -1;
  const selectedShare = (() => {
    if (share && Number(share.total) > 0) return share;
    if (viz.sel?.key === categoryKey && activeIndex >= 0) {
      const row = rows[activeIndex];
      return {
        label: formatSelValue(viz.sel),
        value: Number(row[valueKey] || 0),
        total: pieTotal
      };
    }
    const dominant = rows.reduce((best, row) => {
      const value = Math.abs(Number(row[valueKey] || 0));
      if (!best || value > best.value) {
        return { label: String(row[categoryKey]), value, total: pieTotal };
      }
      return best;
    }, null);
    if (dominant && pieTotal && dominant.value / pieTotal >= 0.5) return dominant;
    return null;
  })();

  return (
    <div className="pie-chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
          <Pie
            data={rows}
            dataKey={valueKey}
            nameKey={categoryKey}
            cx="50%"
            cy="46%"
            innerRadius={58}
            outerRadius={82}
            paddingAngle={rows.length > 1 ? 2 : 0}
            label={makePieLabel(pieTotal, rows, valueKey)}
            labelLine={false}
            isAnimationActive={false}
            cursor="pointer"
            activeIndex={activeIndex >= 0 ? activeIndex : undefined}
            activeShape={ActiveSlice}
          >
            {rows.map((row, i) => {
              let opacity = 1;
              if (viz.sel) {
                if (filtMap) opacity = (filtMap.get(String(row[categoryKey])) || 0) > 0 ? 1 : 0.28;
                else if (viz.sel.key === categoryKey) opacity = viz.dim(categoryKey, row[categoryKey], row);
              }
              return (
                <Cell
                  key={String(row[categoryKey])}
                  fill={row.cor || colors[i % colors.length]}
                  fillOpacity={opacity}
                  cursor="pointer"
                  stroke="#fff"
                  strokeWidth={2}
                  onClick={() => viz.toggle(categoryKey, row[categoryKey])}
                />
              );
            })}
          </Pie>
          <Tooltip content={<PbiTooltip valueFormatter={formatValue} totalBase={pieTotal} />} />
          <Legend
            verticalAlign="bottom"
            iconType="circle"
            iconSize={8}
            wrapperStyle={LEGEND_STYLE}
            formatter={(value, entry) => {
              const raw = Number(entry?.payload?.[valueKey] || 0);
              const pct = pieTotal ? piePctLabel(raw / pieTotal) : "";
              return `${clipLabel(value, 16)} ${pct}`;
            }}
            onClick={(entry) => viz.toggle(categoryKey, entry?.value ?? entry?.payload?.[categoryKey])}
          />
        </PieChart>
      </ResponsiveContainer>
      {selectedShare ? (
        <div className="pie-share-center">
          <strong>{pctText(selectedShare.value, selectedShare.total)}</strong>
          <span>{clipLabel(selectedShare.label || "Seleção", 18)}</span>
        </div>
      ) : null}
    </div>
  );
}

export function InteractiveDualBarChart({
  data,
  categoryKey,
  series,
  viz,
  formatValue,
  formatLabel
}) {
  const rows = data || [];
  const xProps = xCategoryProps(rows, categoryKey, formatLabel);
  const primaryKey = series?.[0]?.dataKey;
  const selectedShare = primaryKey ? chartShare(rows, categoryKey, primaryKey, viz) : null;
  return (
    <ChartPlot share={selectedShare}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ left: 8, right: 12, top: 8, bottom: 4 }} barCategoryGap="32%">
          <ChartGrid />
          <XAxis
            dataKey={categoryKey}
            tick={{ ...AXIS_TICK, textAnchor: xProps.textAnchor }}
            tickLine={false}
            axisLine={false}
            interval={xProps.interval}
            minTickGap={xProps.minTickGap}
            angle={xProps.angle}
            height={xProps.height}
            tickFormatter={xProps.tickFormatter}
          />
          <YAxis width={48} tick={AXIS_TICK} tickLine={false} axisLine={false} tickFormatter={compactAxis} />
          <Tooltip
            cursor={{ fill: "rgba(37,99,235,0.08)" }}
            content={<PbiTooltip labelFormatter={formatLabel} valueFormatter={formatValue} />}
          />
          <Legend iconType="circle" iconSize={8} wrapperStyle={LEGEND_STYLE} />
          {(series || []).map((s) => (
            <Bar key={s.dataKey} dataKey={s.dataKey} name={s.name} fill={s.color} radius={[4, 4, 0, 0]} cursor="pointer" maxBarSize={28}>
              {rows.map((row) => (
                <Cell
                  key={`${s.dataKey}-${row[categoryKey]}`}
                  fillOpacity={viz.dim(categoryKey, row[categoryKey], row)}
                  cursor="pointer"
                  onClick={() => viz.toggle(categoryKey, row[categoryKey])}
                />
              ))}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartPlot>
  );
}

export function matchesViz(row, viz) {
  if (!viz?.sel) return true;
  const related = relatedValue(row, viz.sel);
  if (related != null) return String(related) === String(viz.sel.value);
  if (Object.prototype.hasOwnProperty.call(row, viz.sel.key)) {
    return String(row[viz.sel.key]) === String(viz.sel.value);
  }
  return true;
}

export function uniqueValues(rows, key) {
  return [...new Set((rows || []).map((row) => row?.[key]).filter((value) => value != null && value !== ""))];
}
