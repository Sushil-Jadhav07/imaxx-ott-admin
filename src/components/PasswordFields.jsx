import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { cn, Field, Input } from "@/ui";

/** Password input with a show/hide button. */
export function PasswordInput(props) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? "text" : "password"} className={cn("pr-11", props.className)} />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded text-muted hover:text-text">
        {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </button>
    </div>
  );
}

/** New password + repeat, with the admin password rule as the hint. */
export function NewPasswordFields({ value, onChange, repeat, onRepeat, error, repeatError }) {
  return (
    <>
      <Field label="New password" hint="At least 10 characters, with an uppercase letter, a lowercase letter and a number." error={error}>
        {(p) => <PasswordInput {...p} autoComplete="new-password" value={value} onChange={(e) => onChange(e.target.value)} />}
      </Field>
      <Field label="Repeat the new password" error={repeatError}>{(p) => <PasswordInput {...p} autoComplete="new-password" value={repeat} onChange={(e) => onRepeat(e.target.value)} />}</Field>
    </>
  );
}
