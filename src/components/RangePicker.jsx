/** 7D / 30D / 90D presets plus From and To dates, for the screens that report on a date range (India days). */
import { useState } from "react";
import { Input, Segmented } from "@/ui";
import { daysAgo, rangeProblem, rangeQuery } from "@/lib/overview";

const PRESETS = [{ value: "7", label: "7D", aria: "Last 7 days" }, { value: "30", label: "30D", aria: "Last 30 days" }, { value: "90", label: "90D", aria: "Last 90 days" }];

/** The chosen range: `query` is what the API takes ({ days } for a preset, otherwise { from, to }); `problem` says why it cannot be asked for yet. */
export function useRange(initialDays = 30) {
  const [from, setFrom] = useState(() => daysAgo(initialDays - 1)); const [to, setTo] = useState(() => daysAgo(0));
  const preset = (n) => { setFrom(daysAgo(n - 1)); setTo(daysAgo(0)); };
  const active = PRESETS.find((r) => to === daysAgo(0) && from === daysAgo(Number(r.value) - 1))?.value ?? null;
  return { from, to, setFrom, setTo, preset, active, problem: rangeProblem(from, to), query: rangeQuery(active, from, to) };
}

export function RangePicker({ range: r }) {
  return (
    <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
      <Segmented label="Date range" value={r.active} onChange={(v) => r.preset(Number(v))} options={PRESETS} />
      <label className="flex min-w-[9.5rem] flex-1 items-center gap-2 text-sm text-muted sm:flex-none">From<Input type="date" value={r.from} max={r.to} onChange={(e) => r.setFrom(e.target.value)} className="h-10 min-w-0 flex-1 sm:w-40 sm:flex-none" /></label>
      <label className="flex min-w-[9.5rem] flex-1 items-center gap-2 text-sm text-muted sm:flex-none">To<Input type="date" value={r.to} min={r.from} onChange={(e) => r.setTo(e.target.value)} className="h-10 min-w-0 flex-1 sm:w-40 sm:flex-none" /></label>
    </div>
  );
}
