"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, Tooltip, XAxis, YAxis } from "recharts";
import type { Formats, Translate } from "./presentation";

export const colors = ["#8575ff", "#4cc9ea", "#4ad5a4", "#f4aa67", "#d977eb", "#6485f6"];
const tooltipStyle = { background: "var(--panel-raised)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)" };
const tick = { fill: "var(--muted)", fontSize: 11 };

export function Trend({ data, formats, t, series = ["revenue", "expenses"], height = 263 }: {
  data: { month: number; revenue: number; expenses: number; profit: number; cash: number | null; cumulative: number; ai: number }[];
  formats: Formats; t: Translate; series?: ("revenue" | "expenses" | "profit" | "cash" | "cumulative" | "ai")[]; height?: number;
}) {
  const names = {
    revenue: t("Revenus", "Revenue"), expenses: t("Dépenses", "Expenses"), profit: t("Résultat", "Profit"),
    cash: t("Trésorerie", "Cash"), cumulative: t("Résultat cumulé", "Cumulative profit"), ai: t("Coût IA", "AI cost"),
  };
  const theme = { revenue: colors[0], expenses: colors[1], profit: colors[2], cash: colors[3], cumulative: colors[4], ai: colors[5] };
  return <div className="trend">
    <div className="chart-legend">{series.map(key => <span key={key}><i style={{ background: theme[key] }} />{names[key]}</span>)}</div>
    <AreaChart responsive width="100%" height={height} data={data} margin={{ left: 0, right: 12, top: 13, bottom: 0 }}>
      <defs>{series.map(key => <linearGradient key={key} id={`fill-${key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={theme[key]} stopOpacity={0.30} /><stop offset="100%" stopColor={theme[key]} stopOpacity={0.025} /></linearGradient>)}</defs>
      <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="4 4" />
      <XAxis dataKey="month" tickFormatter={month => `M${month}`} tick={tick} tickLine={false} axisLine={false} tickMargin={11} minTickGap={17} />
      <YAxis width={62} tickFormatter={formats.compact} tick={tick} tickLine={false} axisLine={false} tickCount={5} />
      <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: "var(--muted)" }} labelFormatter={month => `${t("Mois", "Month")} ${month}`} formatter={(value) => value == null ? "—" : formats.money(Number(value))} />
      {series.map(key => <Area key={key} type="monotone" dataKey={key} name={names[key]} stroke={theme[key]} fill={`url(#fill-${key})`} strokeWidth={2.4} activeDot={{ r: 4 }} isAnimationActive={false} />)}
    </AreaChart>
  </div>;
}

export function Donut({ data, center, caption, format, inactive }: {
  data: { name: string; value: number }[]; center: string; caption: string; format: (value: number) => string; inactive: string;
}) {
  const hasData = data.some(row => row.value > 0);
  const visible = hasData ? data : [{ name: inactive, value: 1 }];
  return <>
    <div className="donut">
      <PieChart width={194} height={194} accessibilityLayer>
        <Pie data={visible} dataKey="value" nameKey="name" innerRadius={69} outerRadius={88} cx={97} cy={97}
          stroke="var(--panel)" strokeWidth={2} startAngle={90} endAngle={-270} cornerRadius={5} isAnimationActive={false}>
          {visible.map((row, i) => <Cell key={row.name} fill={hasData ? colors[i % colors.length] : "var(--border)"} />)}
        </Pie>
        {hasData && <Tooltip contentStyle={tooltipStyle} formatter={value => format(Number(value))} />}
      </PieChart>
      <div className="donut-text"><strong title={center}>{center}</strong><span>{caption}</span></div>
    </div>
    <div className="donut-legend">{data.map((item, i) => <div key={item.name}><i style={{ background: colors[i % colors.length] }} /><span>{item.name}</span><b>{format(item.value)}</b></div>)}</div>
  </>;
}

export function Bars({ data, format, height = 193 }: { data: { name: string; value: number; detail?: string }[]; format: (n: number) => string; height?: number }) {
  return <BarChart responsive width="100%" height={height} data={data} layout="vertical" margin={{ right: 17, left: 0 }}>
    <XAxis type="number" hide />
    <YAxis type="category" dataKey="name" tick={tick} axisLine={false} tickLine={false} width={110} interval={0} />
    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--hover)" }} content={({ active, payload }) => {
      const row = payload?.[0]?.payload;
      return active && row ? <div className="chart-tip"><b>{row.name}</b><span>{format(row.value)}</span>{row.detail && <span>{row.detail}</span>}</div> : null;
    }} />
    <Bar dataKey="value" radius={[0, 5, 5, 0]} barSize={13} isAnimationActive={false}>{data.map((row, i) => <Cell key={row.name} fill={colors[i % colors.length]} />)}</Bar>
  </BarChart>;
}
