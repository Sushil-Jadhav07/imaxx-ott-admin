import type { ReactNode } from "react";
export const PageHead = ({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="font-display text-5xl leading-none">{title}</h1>{sub && <p className="mt-1.5 max-w-2xl text-sm text-muted">{sub}</p>}</div>{actions && <div className="flex flex-wrap gap-2">{actions}</div>}</div>
);
export const Card = ({ title, children, className = "", actions }: { title?: string; children: ReactNode; className?: string; actions?: ReactNode }) => (
  <section className={`rounded-xl border border-line bg-surface p-4 ${className}`}>{(title || actions) && <div className="mb-3 flex items-center justify-between gap-2">{title && <h2 className="font-semibold">{title}</h2>}{actions}</div>}{children}</section>
);
export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: readonly (readonly [T, string])[]; label: string }) {
  return <div role="tablist" aria-label={label} className="mb-5 flex flex-wrap gap-2">{items.map(([k, l]) => <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)} className={`h-9 rounded-full border px-4 text-sm font-medium ${value === k ? "border-amber bg-amber/15 text-amber" : "border-line text-muted hover:text-white"}`}>{l}</button>)}</div>;
}
export const Stat = ({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) => (
  <div className="rounded-xl border border-line bg-surface p-4"><p className="text-xs text-muted">{label}</p><p className="mt-1 font-display text-4xl leading-none">{value}</p>{sub && <p className="mt-1 text-xs text-dim">{sub}</p>}</div>
);
