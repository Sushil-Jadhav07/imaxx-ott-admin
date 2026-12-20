/** Multi-select as toggle chips. options: [{ value, label }]. */
export function ChipPicker({ label, options, value, onChange, disabled, empty = "Nothing to choose yet.", error, hint }) {
  const toggle = (v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <div role="group" aria-label={label} className="grid gap-1.5">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      {options.length ? (
        <div className="flex flex-wrap gap-2">
          {options.map((o) => {
            const on = value.includes(o.value);
            return (
              <button key={o.value} type="button" aria-pressed={on} disabled={disabled} onClick={() => toggle(o.value)}
                className={`min-h-8 rounded-full border px-3 py-1 text-sm transition-colors disabled:opacity-60 ${on ? "border-amber bg-amber/15 font-medium text-amber-ink" : "border-line text-muted hover:text-text"}`}>{o.label}</button>
            );
          })}
        </div>
      ) : <p className="text-sm text-dim">{empty}</p>}
      {(error || hint) && <p role={error ? "alert" : undefined} className={`text-xs ${error ? "text-bad" : "text-dim"}`}>{error ?? hint}</p>}
    </div>
  );
}
