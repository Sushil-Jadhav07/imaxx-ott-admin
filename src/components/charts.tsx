"use client";
import { useId } from "react";

/** Minimal accessible SVG area/line chart. `data` is [label, value]. Includes a text summary for screen readers. */
export function LineChart({ data, label, format = (n: number) => String(Math.round(n)), color = "#FFB33C" }: { data: [string, number][]; label: string; format?: (n: number) => string; color?: string }) {
  const id = useId();
  const W = 640, H = 200, P = { l: 44, r: 8, t: 10, b: 24 };
  const max = Math.max(1, ...data.map((d) => d[1]));
  const x = (i: number) => P.l + (data.length < 2 ? 0 : (i / (data.length - 1)) * (W - P.l - P.r));
  const y = (v: number) => P.t + (1 - v / max) * (H - P.t - P.b);
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d[1]).toFixed(1)}`).join(" ");
  const area = data.length ? `${line} L${x(data.length - 1)},${H - P.b} L${x(0)},${H - P.b} Z` : "";
  const ticks = [0, 0.5, 1].map((t) => t * max);
  const total = data.reduce((a, d) => a + d[1], 0);
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={id} className="w-full">
        <title id={id}>{label}. Total {format(total)} over {data.length} days.</title>
        <defs><linearGradient id={`${id}g`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity="0.35" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
        {ticks.map((t) => <g key={t}><line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="#1f2b3b" /><text x={P.l - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill="#8a9bb0">{format(t)}</text></g>)}
        {data.length > 0 && [0, Math.floor((data.length - 1) / 2), data.length - 1].map((i) => <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"} fontSize="10" fill="#8a9bb0">{data[i][0].slice(5)}</text>)}
        <path d={area} fill={`url(#${id}g)`} /><path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      </svg>
    </figure>
  );
}

export function Bars({ rows, format = (n: number) => String(n) }: { rows: { label: string; value: number }[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return <ul className="grid gap-2">{rows.map((r) => <li key={r.label} className="grid grid-cols-[minmax(0,10rem)_1fr_4rem] items-center gap-2 text-sm"><span className="truncate text-muted">{r.label}</span><span className="h-2.5 rounded-full bg-surface-3"><span className="block h-full rounded-full bg-amber" style={{ width: `${(r.value / max) * 100}%` }} /></span><span className="text-right tabular-nums">{format(r.value)}</span></li>)}</ul>;
}
