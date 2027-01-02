/** Rewards & referrals. Reading needs rewards.view or rewards.manage; changing rules, deciding referrals and adjusting coins need rewards.manage. */
import { useMutation } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Field, Input, Notice, Skeleton } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { Card, PageHead, Tabs } from "@/components/ui";
import { useFilters } from "@/components/list";
import { userName } from "@/lib/customerForm";

const Stats = lazy(() => import("@/components/rewards/Stats"));
const Referrals = lazy(() => import("@/components/rewards/Referrals"));
const Rules = lazy(() => import("@/components/rewards/Rules"));
const UserCoins = lazy(() => import("@/components/rewards/UserCoins"));
const UserWallet = lazy(() => import("@/components/rewards/UserWallet"));

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Finds a user by email (needs users.view) or takes a user id, then shows that user's coins. */
function CoinLookup() {
  const { can } = useStaff(); const f = useFilters();
  const lookup = can("users.view");
  const userId = f.get("user");
  const [text, setText] = useState(""); const [error, setError] = useState("");
  const [who, setWho] = useState(null);
  const find = useMutation({
    mutationFn: (v) => api.users.lookup(v),
    onSuccess: (u) => { setWho(u); setError(""); f.setMany({ user: u.id, tab: "coins" }); },
    onError: (e) => setError(e.code === "USER_NOT_FOUND" || e.status === 404 ? "No user has that email." : errMsg(e)),
  });
  const submit = (e) => {
    e.preventDefault(); const v = text.trim(); setError("");
    if (!v) { setError(lookup ? "Enter the user's email or id." : "Enter the user's id."); return; }
    if (UUID.test(v)) { setWho(null); f.setMany({ user: v, tab: "coins" }); return; }
    if (!lookup) { setError("Enter the user's id. Finding a user by email needs the users.view permission."); return; }
    find.mutate(v);
  };
  return (
    <div className="grid gap-4">
      <form onSubmit={submit} noValidate className="flex flex-wrap items-end gap-3">
        <Field label={lookup ? "User email or id" : "User id"} error={error} className="w-full sm:w-96">{(p) => <Input {...p} type="search" value={text} onChange={(e) => setText(e.target.value)} />}</Field>
        <Button type="submit" loading={find.isPending}><Search className="size-4" aria-hidden />Show diamonds and wallet</Button>
      </form>
      {userId ? (
        <>
          <p className="text-sm text-muted">{who ? <>{userName(who)} · </> : null}{can("users.view") ? <Link to={`/users/${userId}`} className="text-amber-ink hover:underline">Open the user</Link> : <span className="font-mono text-xs">{userId}</span>}</p>
          <Suspense fallback={<Skeleton className="h-60" />}><div className="grid gap-4"><UserCoins key={userId} userId={userId} /><UserWallet key={`w-${userId}`} userId={userId} /></div></Suspense>
        </>
      ) : <Card><p className="text-sm text-muted">Look up a user to see their diamonds and wallet{can("rewards.manage") ? ", and to add or remove them" : ""}.</p></Card>}
    </div>
  );
}

export default function Rewards() {
  const f = useFilters(); const { can } = useStaff();
  const TABS = [["stats", "Overview"], ["referrals", "Referrals"], ["rules", "Rules"], ["coins", "User diamonds"]];
  const tab = TABS.some(([k]) => k === f.get("tab")) ? f.get("tab") : "stats";
  const go = (k) => f.setMany({ tab: k === "stats" ? "" : k, status: "", flagged: "", q: "", user: tab === "coins" && k === "coins" ? f.get("user") : "" });
  return (
    <>
      <PageHead title="Rewards & referrals" sub="Referral results, the rules for diamonds, watch rewards and referrals, and each user's diamonds and wallet." />
      {!can("rewards.manage") && <Notice tone="info" className="mb-4">You can read this page but not change anything. Changing rules, referrals, diamonds and wallets needs the rewards.manage permission.</Notice>}
      <Tabs label="Rewards sections" value={tab} onChange={go} items={TABS} />
      <Suspense fallback={<Skeleton className="h-60" />}>
        {tab === "stats" && <Stats onOpenQueue={() => f.setMany({ tab: "referrals", status: "held" })} />}
        {tab === "referrals" && <Referrals />}
        {tab === "rules" && <Rules />}
        {tab === "coins" && <CoinLookup />}
      </Suspense>
    </>
  );
}
