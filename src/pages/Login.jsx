import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Clapperboard, LifeBuoy, Lock, ShieldCheck, Users } from "lucide-react";
import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Button, Field, Input, Notice, ThemeToggle } from "@/ui";
import { api, errCode, errMsg, ME_KEY } from "@/lib/client";
import { passwordProblem } from "@/lib/rules";
import { firstAllowed } from "@/components/Shell";
import { LogoCrop } from "@/components/Brand";
import { NewPasswordFields, PasswordInput } from "@/components/PasswordFields";

const MESSAGES = {
  INVALID_CREDENTIALS: "Wrong email or password.",
  ACCOUNT_DISABLED: "This account is disabled. Ask a Super admin to enable it.",
  CHALLENGE_EXPIRED: "The code step expired. Enter your email and password again.",
  RESET_TOKEN_INVALID: "The reset link expired. Start again to get a new code.",
};
const SESSION_REASONS = {
  SESSION_REVOKED: "Your session was ended. Sign in again.",
  REFRESH_TOKEN_EXPIRED: "Your session expired. Sign in again.",
  INVALID_REFRESH_TOKEN: "Your session is no longer valid. Sign in again.",
  INVALID_TOKEN: "Your session is no longer valid. Sign in again.",
  REFRESH_TOKEN_USED: "Your session is no longer valid. Sign in again.",
  ACCOUNT_DISABLED: "This account was disabled.",
};
const digits = (s) => s.replace(/\D/g, "").slice(0, 6);
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export default function Login() {
  const navigate = useNavigate(); const qc = useQueryClient(); const { state } = useLocation();
  const [step, setStep] = useState("password"); // password | 2fa | forgot | otp | reset
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [code, setCode] = useState(""); const [challenge, setChallenge] = useState(""); const [resetToken, setResetToken] = useState("");
  const [next, setNext] = useState(""); const [repeat, setRepeat] = useState("");
  const [err, setErr] = useState(""); const [note, setNote] = useState(SESSION_REASONS[state?.reason] ?? ""); const [busy, setBusy] = useState(false);
  const [fields, setFields] = useState({});

  if (api.hasSession() && !busy && step === "password") return <Navigate to="/" replace />;

  const go = (s, message = "") => { setStep(s); setErr(""); setNote(message); setCode(""); setFields({}); };

  const run = async (fn) => {
    setErr(""); setBusy(true);
    try { await fn(); } catch (e) {
      const c = errCode(e);
      if (c === "CHALLENGE_EXPIRED") { go("password"); setErr(MESSAGES[c]); }
      else if (c === "TWO_FACTOR_INVALID") {
        const left = e.details?.attemptsLeft;
        if (left === 0) { go("password"); setErr("Too many wrong codes. Sign in again."); }
        else { setCode(""); setErr(`Wrong code.${left !== undefined ? ` ${left} ${left === 1 ? "attempt" : "attempts"} left.` : ""}`); }
      } else if (c === "RESET_TOKEN_INVALID" && step === "reset") { go("forgot"); setErr(MESSAGES[c]); }
      else setErr(errMsg(e, MESSAGES));
    } finally { setBusy(false); }
  };

  const enter = async () => {
    const me = await api.me.get();
    qc.setQueryData(ME_KEY, me);
    navigate(firstAllowed(me), { replace: true });
  };

  const submit = (e) => {
    e.preventDefault();
    const bad = {};
    if (step === "password" || step === "forgot") { if (!isEmail(email.trim())) bad.email = "Enter a valid email address."; }
    if (step === "password" && !password) bad.password = "Enter your password.";
    if ((step === "2fa" || step === "otp") && !code) bad.code = "Enter the code.";
    if (step === "2fa" && code && code.length !== 6) bad.code = "Enter all 6 digits.";
    if (step === "reset") { bad.next = passwordProblem(next) || undefined; if (next !== repeat) bad.repeat = "The two passwords do not match."; }
    setFields(bad);
    if (Object.values(bad).some(Boolean)) return;
    run(async () => {
      if (step === "password") {
        const d = await api.auth.login(email.trim(), password);
        setNote("");
        if (d.twoFactorRequired) { setChallenge(d.challengeToken); setPassword(""); go("2fa"); } else await enter();
      } else if (step === "2fa") { await api.auth.login2fa(challenge, code); await enter(); }
      else if (step === "forgot") { await api.auth.forgot(email.trim()); go("otp", "If that email belongs to a staff account, a code has been sent to it."); }
      else if (step === "otp") { const d = await api.auth.verifyOtp(email.trim(), code.trim()); setResetToken(d.resetToken); go("reset"); }
      else { await api.auth.resetPassword(resetToken, next); setNext(""); setRepeat(""); setResetToken(""); setPassword(""); go("password", "Password saved. Sign in with it now."); }
    });
  };

  const heads = {
    password: ["Welcome back", "Sign in with your staff account."],
    "2fa": ["Two-step check", "Enter the 6-digit code from your authenticator app."],
    forgot: ["Forgot or set password", "We will email a code so you can set a new password. Invited staff use this to set their first password."],
    otp: ["Check your email", "Enter the code we emailed you."],
    reset: ["Choose a new password", "At least 10 characters, with upper case, lower case and a number."],
  };
  const action = { password: "Sign in", "2fa": "Verify code", forgot: "Email me a code", otp: "Check code", reset: "Save password" };
  const flow = { forgot: 1, otp: 2, reset: 3 }[step];
  const [head, sub] = heads[step];

  return (
    <div className="min-h-dvh lg:grid lg:h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:overflow-hidden">
      <InfoPanel />

      <section aria-label="Sign in" className="relative flex min-h-dvh flex-col lg:h-dvh lg:min-h-0">
        <ThemeToggle className="absolute right-5 top-5 z-10" />
        <div className="grid flex-1 place-items-center overflow-y-auto px-6 py-16">
          <form key={step} onSubmit={submit} noValidate className="grid w-full max-w-sm content-start gap-5 animate-[imaxx-pop_.25s_ease-out]">
            <span className="mb-2 flex items-center justify-center gap-2 lg:hidden"><LogoCrop part="icon" height="40px" /><span className="font-brand text-3xl leading-none tracking-[0.07em]">IMAXX<span className="ml-1.5 text-amber-ink">ADMIN</span></span></span>
            <div className="grid gap-1.5">
              {flow && (
                <ol aria-label={`Step ${flow} of 3`} className="mb-2 flex gap-1.5">
                  {[1, 2, 3].map((n) => <li key={n} aria-hidden className={`h-1 flex-1 rounded-full ${n <= flow ? "bg-amber" : "bg-surface-3"}`} />)}
                </ol>
              )}
              <h1 className="font-display text-3xl leading-tight">{head}</h1>
              <p className="text-sm text-muted">{sub}</p>
            </div>
            {note && <Notice tone="info">{note}</Notice>}
            {err && <Notice tone="bad" title={step === "password" ? "Sign-in failed" : undefined}>{err}</Notice>}
            {(step === "password" || step === "forgot") && <Field label="Work email" error={fields.email}>{(p) => <Input {...p} type="email" autoComplete="username" autoFocus placeholder="name@imaxx.tv" className="h-11" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>}
            {step === "password" && (
              <div className="grid gap-1.5">
                <Field label="Password" error={fields.password}>{(p) => <PasswordInput {...p} autoComplete="current-password" className="h-11" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
                <button type="button" onClick={() => go("forgot")} className="justify-self-end rounded text-xs font-medium text-amber-ink hover:underline">Forgot or set password?</button>
              </div>
            )}
            {step === "2fa" && <Field label="6-digit code" error={fields.code}>{(p) => <Input {...p} inputMode="numeric" autoComplete="one-time-code" autoFocus placeholder="••••••" className="h-14 text-center font-mono text-2xl tracking-[0.6em]" value={code} onChange={(e) => setCode(digits(e.target.value))} />}</Field>}
            {step === "otp" && <Field label="Code from the email" error={fields.code}>{(p) => <Input {...p} autoComplete="one-time-code" autoFocus className="h-12 text-center font-mono text-lg tracking-[0.3em]" value={code} onChange={(e) => setCode(e.target.value.trim())} />}</Field>}
            {step === "reset" && <NewPasswordFields value={next} onChange={setNext} repeat={repeat} onRepeat={setRepeat} error={fields.next} repeatError={fields.repeat} />}
            <Button type="submit" size="lg" loading={busy} className="h-12 w-full">{action[step]}</Button>
            {step !== "password" && <button type="button" onClick={() => go("password")} className="inline-flex items-center gap-1 justify-self-center rounded text-sm text-muted hover:text-text"><ArrowLeft className="size-4" aria-hidden />Back to sign in</button>}
            <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-xs text-dim"><Lock className="size-3.5" aria-hidden />Staff only. Sign-ins are recorded in the audit log.</p>
          </form>
        </div>
      </section>
    </div>
  );
}

const FEATURES = [
  [Clapperboard, "Catalogue and live", "Titles, uploads, home screens and live streams."],
  [Users, "Viewers and money", "Accounts, plans, payments and rewards."],
  [LifeBuoy, "Support", "Tickets, help centre and push messages."],
  [ShieldCheck, "Safe access", "Roles, two-step sign-in and an audit log."],
];
/** Poster-like tiles for the backdrop: warm gradients only, no real artwork. */
const TILES = ["from-amber/70 to-amber-deep/10", "from-chart-5/60 to-transparent", "from-chart-2/60 to-transparent", "from-chart-4/50 to-transparent", "from-chart-6/60 to-transparent", "from-amber/40 to-transparent"];
/** Drops the extra lines on short laptop screens, so the panel never scrolls. */
const SHORT = "[@media(max-height:760px)]:hidden";

/** Left half: what the dashboard is for. Exactly one screen tall; hidden on small screens, where the form stands alone. */
function InfoPanel() {
  return (
    <aside className="relative hidden h-dvh overflow-hidden border-r border-line-soft bg-sidebar lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-12">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -right-24 -top-10 grid rotate-12 grid-cols-4 gap-4 opacity-[0.22]">
          {Array.from({ length: 16 }, (_, i) => <div key={i} className={`aspect-2/3 w-28 rounded-xl bg-linear-to-b ${TILES[(i * 5) % TILES.length]} ring-1 ring-white/5`} />)}
        </div>
        <div className="absolute inset-0 bg-linear-to-r from-sidebar via-sidebar/90 to-sidebar/40" />
        <div className="absolute -bottom-40 -left-32 size-136 rounded-full bg-amber/15 blur-3xl" />
      </div>

      <div className="relative flex items-center gap-3">
        <LogoCrop part="icon" height="46px" />
        <div><p className="font-brand text-3xl leading-none tracking-[0.07em]">IMAXX<span className="ml-2 text-amber-ink">ADMIN</span></p><p className="mt-0.5 text-xs text-muted">Staff dashboard for IMAXX TV</p></div>
      </div>

      <div className="relative max-w-xl">
        <p className={`mb-4 inline-flex items-center gap-2 rounded-full border border-amber/30 bg-amber/10 px-3 py-1 text-xs font-semibold text-amber-ink ${SHORT}`}><span className="size-1.5 rounded-full bg-amber" />Movies · Series · Live</p>
        <h2 className="font-display text-4xl leading-[1.1] xl:text-[2.75rem]">Run IMAXX TV<br />from one place.</h2>
        <p className="mt-3 max-w-md text-sm text-muted xl:text-base">Publish titles, follow revenue and watch time, answer viewers and keep every change on record.</p>
        <ul className="mt-7 grid grid-cols-2 gap-3">
          {FEATURES.map(([Icon, title, text]) => (
            <li key={title} className="rounded-2xl border border-line-soft bg-surface/60 p-4 backdrop-blur-sm">
              <span aria-hidden className="grid size-9 place-items-center rounded-lg bg-amber/15 text-amber-ink"><Icon className="size-[18px]" /></span>
              <p className="mt-3 text-sm font-semibold">{title}</p>
              <p className={`mt-0.5 text-xs text-muted ${SHORT}`}>{text}</p>
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-xs text-dim">© {new Date().getFullYear()} IMAXX TV · For authorised staff only</p>
    </aside>
  );
}
