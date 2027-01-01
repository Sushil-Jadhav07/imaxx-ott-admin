/**
 * Slug input with a "/" prefix. The form makes the slug from the name (see followSlug in lib/rules); this field tidies
 * what is typed and offers "Make from name" when the slug no longer matches the name.
 */
import { Link2, RefreshCw } from "lucide-react";
import { Field, Input } from "@/ui";
import { slugify, typedSlug } from "@/lib/rules";

export function SlugField({ value, onChange, name, label = "Slug", hint, error, disabled, className, placeholder = "made-from-the-name" }) {
  const fromName = slugify(name);
  const follows = !!fromName && value === fromName;
  const note = error ? undefined
    : follows ? "Made from the name automatically. Type here to set your own."
    : !fromName && name?.trim() ? "The name has no English letters, so type a slug."
    : hint ?? "Lowercase English letters, numbers and dashes.";
  return (
    <Field label={label} error={error} hint={note} className={className}>
      {(p) => (
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center rounded-md border border-line bg-surface-2 transition-colors hover:border-amber/50 focus-within:border-amber aria-[invalid=true]:border-bad" aria-invalid={p["aria-invalid"]}>
            <span className="flex items-center gap-1 pl-3 text-dim" aria-hidden>{follows ? <Link2 className="size-3.5 text-amber-ink" /> : null}<span className="font-mono text-sm">/</span></span>
            <Input {...p} disabled={disabled} placeholder={placeholder} className="border-0 bg-transparent pl-1 font-mono" value={value} onChange={(e) => onChange(typedSlug(e.target.value))} onBlur={() => value !== value.replace(/^-+|-+$/g, "") && onChange(value.replace(/^-+|-+$/g, ""))} />
          </div>
          {!disabled && fromName && value !== fromName && (
            <button type="button" onClick={() => onChange(fromName)} title={`Use ${fromName}`} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border border-line px-3 text-xs font-medium text-muted transition-colors hover:border-amber/50 hover:text-text">
              <RefreshCw className="size-3.5" aria-hidden />Make from name
            </button>
          )}
        </div>
      )}
    </Field>
  );
}
