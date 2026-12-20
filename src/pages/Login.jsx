import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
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

  const titles = { password: "Sign in with your staff account.", "2fa": "Enter the 6-digit code from your authenticator app.", forgot: "We will email a code so you can set a new password. Invited staff use this to set their first password.", otp: "Enter the code we emailed you.", reset: "Choose a new password." };
  const action = { password: "Sign in", "2fa": "Verify code", forgot: "Email me a code", otp: "Check code", reset: "Save password" };

  return (
    <div className="relative grid min-h-dvh place-items-center p-4 pt-20">
      <ThemeToggle className="absolute right-4 top-4" />
      <form onSubmit={submit} noValidate className="grid w-full max-w-md content-start gap-4 rounded-2xl border border-line bg-surface p-6 shadow-card">
        <div className="flex items-center gap-4"><LogoCrop part="full" height="104px" /><div className="min-w-0"><p className="font-brand text-4xl leading-none tracking-[0.07em] sm:text-5xl">IMAXX<span className="ml-2 text-amber-ink">ADMIN</span></p><p className="mt-1 text-sm text-muted">Staff dashboard</p></div></div>
        <p className="text-sm text-muted">{titles[step]}</p>
        {note && <Notice tone="info">{note}</Notice>}
        {err && <Notice tone="bad" title={step === "password" ? "Sign-in failed" : undefined}>{err}</Notice>}
        {(step === "password" || step === "forgot") && <Field label="Work email" error={fields.email}>{(p) => <Input {...p} type="email" autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>}
        {step === "password" && <Field label="Password" error={fields.password}>{(p) => <PasswordInput {...p} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>}
        {step === "2fa" && <Field label="6-digit code" error={fields.code}>{(p) => <Input {...p} inputMode="numeric" autoComplete="one-time-code" autoFocus className="tracking-[0.4em]" value={code} onChange={(e) => setCode(digits(e.target.value))} />}</Field>}
        {step === "otp" && <Field label="Code from the email" error={fields.code}>{(p) => <Input {...p} autoComplete="one-time-code" autoFocus value={code} onChange={(e) => setCode(e.target.value.trim())} />}</Field>}
        {step === "reset" && <NewPasswordFields value={next} onChange={setNext} repeat={repeat} onRepeat={setRepeat} error={fields.next} repeatError={fields.repeat} />}
        <Button type="submit" size="lg" loading={busy}>{action[step]}</Button>
        {step === "password"
          ? <button type="button" onClick={() => go("forgot")} className="justify-self-center rounded text-sm text-amber-ink hover:underline">Forgot / set password</button>
          : <button type="button" onClick={() => go("password")} className="inline-flex items-center gap-1 justify-self-center rounded text-sm text-muted hover:text-text"><ArrowLeft className="size-4" aria-hidden />Back to sign in</button>}
      </form>
    </div>
  );
}
