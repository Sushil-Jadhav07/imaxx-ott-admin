/** Pieces shared by the single and the bulk price editors. */
import { cn } from "@/ui";
import { ACCESS_TYPES } from "@/contracts";

/** The ways to watch as toggle buttons. */
export function AccessChips({ value, onChange, label = "Ways to watch", disabled, small, id, ...aria }) {
  const toggle = (k) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  return (
    <div id={id} role="group" aria-label={label} {...aria} className="flex flex-wrap gap-1.5">
      {ACCESS_TYPES.map(([k, name]) => (
        <button key={k} type="button" aria-pressed={value.includes(k)} disabled={disabled} onClick={() => toggle(k)}
          className={cn("rounded-full border font-medium transition-colors disabled:opacity-60", small ? "h-7 px-2.5 text-xs" : "h-9 px-3.5 text-sm", value.includes(k) ? "border-amber bg-amber/15 text-amber-ink" : "border-line text-muted hover:text-text")}>{name}</button>
      ))}
    </div>
  );
}
