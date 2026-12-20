import { useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import { useState } from "react";
import { Badge, Button, Field, Input, Notice, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, ME_KEY, useStaff } from "@/lib/client";
import { passwordProblem } from "@/lib/rules";
import { Card, PageHead } from "@/components/ui";
import { NewPasswordFields, PasswordInput } from "@/components/PasswordFields";

const MESSAGES = {
  INVALID_CURRENT_PASSWORD: "The current password is wrong.",
  INVALID_PASSWORD: "The password is wrong.",
  TWO_FACTOR_INVALID: "That code is wrong. Check the time on your phone and try the newest code.",
  TWO_FACTOR_SETUP_EXPIRED: "The setup expired after 10 minutes. Start it again.",
  TWO_FACTOR_ALREADY_ENABLED: "Two-step sign-in is already on.",
  TWO_FACTOR_NOT_ENABLED: "Two-step sign-in is already off.",
};
const digits = (s) => s.replace(/\D/g, "").slice(0, 6);

function ChangePassword() {
  const { toast } = useToast();
  const [current, setCurrent] = useState(""); const [next, setNext] = useState(""); const [repeat, setRepeat] = useState("");
  const [fields, setFields] = useState({}); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setErr("");
    const bad = { current: current ? undefined : "Enter your current password.", next: passwordProblem(next) || undefined, repeat: next === repeat ? undefined : "The two passwords do not match." };
    setFields(bad);
    if (Object.values(bad).some(Boolean)) return;
    setBusy(true);
    try {
      const r = await api.me.changePassword(current, next);
      setCurrent(""); setNext(""); setRepeat("");
      toast(`Password changed. Other sessions signed out: ${r?.signedOutSessions ?? 0}.`);
    } catch (e2) { setErr(errMsg(e2, MESSAGES)); } finally { setBusy(false); }
  };
  return (
    <Card title="Change password">
      <form onSubmit={submit} noValidate className="grid gap-4">
        {err && <Notice tone="bad">{err}</Notice>}
        <Field label="Current password" error={fields.current}>{(p) => <PasswordInput {...p} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />}</Field>
        <NewPasswordFields value={next} onChange={setNext} repeat={repeat} onRepeat={setRepeat} error={fields.next} repeatError={fields.repeat} />
        <p className="text-xs text-dim">Changing the password signs you out everywhere else.</p>
        <Button type="submit" loading={busy} className="justify-self-start">Change password</Button>
      </form>
    </Card>
  );
}

function TwoFactor({ on, refresh }) {
  const { toast } = useToast();
  const [setup, setSetup] = useState(null); // { secret, qr }
  const [code, setCode] = useState(""); const [password, setPassword] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const run = async (fn) => { setErr(""); setBusy(true); try { await fn(); } catch (e) { setErr(errMsg(e, MESSAGES)); if (e.code === "TWO_FACTOR_SETUP_EXPIRED") setSetup(null); } finally { setBusy(false); } };
  const start = () => run(async () => { const d = await api.me.setup2fa(); setSetup({ secret: d.secret, qr: await QRCode.toDataURL(d.otpauthUrl, { margin: 1, width: 220 }) }); setCode(""); });
  const enable = (e) => { e.preventDefault(); if (code.length !== 6) return setErr("Enter the 6-digit code."); run(async () => { await api.me.enable2fa(code); setSetup(null); setCode(""); await refresh(); toast("Two-step sign-in is on"); }); };
  const disable = (e) => { e.preventDefault(); if (!password || code.length !== 6) return setErr("Enter your password and the 6-digit code."); run(async () => { await api.me.disable2fa(password, code); setPassword(""); setCode(""); await refresh(); toast("Two-step sign-in is off"); }); };
  return (
    <Card title="Two-step sign-in (2FA)" actions={<Badge tone={on ? "ok" : "neutral"}>{on ? "On" : "Off"}</Badge>}>
      {err && <Notice tone="bad" className="mb-4">{err}</Notice>}
      {!on && !setup && <div className="grid gap-3"><p className="text-sm text-muted">Ask for a code from an authenticator app (Google Authenticator, Microsoft Authenticator, Authy, 1Password) every time you sign in.</p><Button onClick={start} loading={busy} className="justify-self-start">Set up 2FA</Button></div>}
      {!on && setup && (
        <form onSubmit={enable} noValidate className="grid gap-4">
          <p className="text-sm text-muted">1. Scan this code with your authenticator app. 2. Type the 6-digit code it shows. The setup expires after 10 minutes.</p>
          <img src={setup.qr} alt="QR code to add this account to an authenticator app" width="220" height="220" className="rounded-lg border border-line bg-white p-1" />
          <p className="text-sm text-muted">Or type this secret by hand:<code className="mt-1 block break-all rounded bg-surface-3 px-2 py-1 font-mono text-text">{setup.secret}</code></p>
          <Field label="6-digit code">{(p) => <Input {...p} inputMode="numeric" autoComplete="one-time-code" className="max-w-48 tracking-[0.4em]" value={code} onChange={(e) => setCode(digits(e.target.value))} />}</Field>
          <div className="flex gap-2"><Button type="submit" loading={busy}>Turn on 2FA</Button><Button variant="ghost" onClick={() => { setSetup(null); setErr(""); }}>Cancel</Button></div>
        </form>
      )}
      {on && (
        <form onSubmit={disable} noValidate className="grid gap-4">
          <p className="text-sm text-muted">To turn it off, confirm your password and a current code.</p>
          <Field label="Password">{(p) => <PasswordInput {...p} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
          <Field label="6-digit code">{(p) => <Input {...p} inputMode="numeric" autoComplete="one-time-code" className="max-w-48 tracking-[0.4em]" value={code} onChange={(e) => setCode(digits(e.target.value))} />}</Field>
          <Button type="submit" variant="danger" loading={busy} className="justify-self-start">Turn off 2FA</Button>
        </form>
      )}
    </Card>
  );
}

export default function Account() {
  const { me } = useStaff(); const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ME_KEY });
  return (
    <>
      <PageHead title="My account" sub={`${me.name} · ${me.email}`} />
      <p className="mb-5 flex flex-wrap items-center gap-2 text-sm text-muted"><Badge tone="amber">{me.role.name}</Badge>{me.lastLoginAt && <span>Last sign-in {fmtDateTime(me.lastLoginAt)}</span>}</p>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <TwoFactor on={!!me.twoFactorEnabled} refresh={refresh} />
        <ChangePassword />
      </div>
    </>
  );
}
