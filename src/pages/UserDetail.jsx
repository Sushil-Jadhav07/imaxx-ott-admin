/** One user (/admin/users/{id}): account, profiles, devices, access, payments, watch history and the account actions. */
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Badge, Button, Notice, Table, Td, Th, THead, Tr } from "@/ui";
import { api, fmtDate, fmtDateTime, useStaff } from "@/lib/client";
import { rupees, userName, who } from "@/lib/customerForm";
import { DEVICE_PLATFORMS, USER_STATUSES } from "@/contracts";
import { Card, PageHead } from "@/components/ui";
import { Pager, QueryState, usePage } from "@/components/list";
import { Entitlements } from "@/components/users/Entitlements";
import { PaymentsTable } from "@/components/users/PaymentsTable";
import { useUserActions } from "@/components/users/useUserActions";
import { WatchHistory } from "@/components/users/WatchHistory";
import UserCoins from "@/components/rewards/UserCoins";
import UserWallet from "@/components/rewards/UserWallet";
import { STATUS_TONE } from "@/components/users/messages";

const statusLabel = Object.fromEntries(USER_STATUSES);
const platformLabel = Object.fromEntries(DEVICE_PLATFORMS);
const yesNo = (v) => (v ? "Yes" : "No");

function Facts({ rows }) {
  return <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>;
}
const contact = (value, verified) => (value ? <>{value} <Badge tone={verified ? "ok" : "neutral"}>{verified ? "verified" : "not verified"}</Badge></> : "Not given");

function Profile({ data }) {
  const { can } = useStaff();
  const { user, profiles, devices, entitlements, autopay, payments, activity } = data;
  const actions = useUserActions(user);
  const devicePage = usePage(devices);
  const manage = can("users.manage");
  const deleted = user.status === "deleted";
  const button = (type, label, variant = "secondary") => <Button variant={variant} disabled={actions.busy} onClick={() => actions.open(type)}>{label}</Button>;
  return (
    <>
      <PageHead title={userName(user)} sub={[user.email, user.phone].filter(Boolean).join(", ") || undefined}
        actions={manage && !deleted && <>
          {user.status === "blocked" ? button("unblock", "Unblock") : button("block", "Block", "danger")}
          {devices.some((d) => d.signedIn) && button("signOut", "Sign out everywhere")}
          {user.hasParentalPin && button("resetPin", "Reset parental PIN")}
          {button("remove", "Delete user", "danger")}
        </>} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        {user.blocked && <Notice tone="bad" title={`Blocked on ${fmtDateTime(user.blocked.at)}${user.blocked.by ? ` by ${user.blocked.by.name}` : ""}`}>{user.blocked.reason}</Notice>}
        {user.status === "deletion_requested" && <Notice tone="warn" title="The user asked to delete this account">{user.purgeAfter ? `It is deleted automatically after ${fmtDateTime(user.purgeAfter)}.` : "It is deleted automatically after the grace period."}</Notice>}
        {deleted && <Notice tone="info" title="This account is deleted">{user.deletedAt ? `Deleted on ${fmtDateTime(user.deletedAt)}. ` : ""}Only payment records are kept.</Notice>}

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
          <Card title="Account" actions={<Badge tone={STATUS_TONE[user.status] ?? "neutral"}>{statusLabel[user.status] ?? user.status}</Badge>}>
            <Facts rows={[
              ["Email", contact(user.email, user.emailVerified)], ["Phone", contact(user.phone, user.phoneVerified)], ["Language", user.language],
              ["Signed up", fmtDateTime(user.createdAt)], ["Last sign-in", fmtDateTime(user.lastLoginAt) || "Never"],
              ["Password", yesNo(user.hasPassword)], ["Google linked", yesNo(user.googleLinked)], ["Parental PIN", user.hasParentalPin ? "Set" : "Not set"],
              ["User id", user.id],
            ]} />
          </Card>
          <Card title="Activity and renewal">
            <Facts rows={[
              ["Titles watched", activity.titlesWatched], ["Watchlist", activity.watchlistCount], ["Last watched", fmtDateTime(activity.lastWatchedAt) || "Never"],
              ["Auto-renewal", autopay ? <>{autopay.plan?.name ?? "On"} <Badge tone={autopay.renews ? "ok" : "neutral"}>{autopay.status}</Badge></> : "None"],
              ...(autopay?.renews && autopay.nextChargeAt ? [["Next charge", `${autopay.renewalAmount != null ? `${rupees(autopay.renewalAmount)} on ` : ""}${fmtDate(autopay.nextChargeAt)}`]] : []),
              ...(autopay && !autopay.renews && autopay.accessUntil ? [["Access until", fmtDate(autopay.accessUntil)]] : []),
            ]} />
            <p className="mt-4 text-[13px] font-medium text-muted">Profiles</p>
            {profiles.length
              ? <ul className="mt-1 flex flex-wrap gap-2">{profiles.map((p) => <li key={p.id} className="rounded-full border border-line px-3 py-1 text-sm">{p.name}<span className="text-dim"> · {p.maxAgeRating}{p.isKids ? ", kids" : ""}{p.isLocked ? ", locked" : ""}{p.isPrimary ? ", main" : ""}</span></li>)}</ul>
              : <p className="text-sm text-muted">No profiles.</p>}
          </Card>
        </div>

        <Card title="Devices">
          {devices.length ? (
            <Table caption="Devices" tableClassName="min-w-[44rem]">
              <THead><Th>Device</Th><Th>Platform</Th><Th>Last seen</Th><Th>State</Th><Th><span className="sr-only">Actions</span></Th></THead>
              <tbody>
                {devicePage.rows.map((d) => (
                  <Tr key={d.id}>
                    <Td><p className="font-medium">{d.deviceName || "Unnamed device"}</p>{d.appVersion && <p className="text-xs text-dim">app {d.appVersion}</p>}</Td>
                    <Td className="text-muted">{platformLabel[d.platform] ?? d.platform}</Td>
                    <Td className="whitespace-nowrap text-muted">{fmtDateTime(d.lastSeenAt)}{d.lastIp && <span className="block text-xs text-dim">IP {d.lastIp}</span>}</Td>
                    <Td><Badge tone={d.signedIn ? "ok" : "neutral"}>{d.signedIn ? "signed in" : "signed out"}</Badge>{d.watchingNow && <span className="mt-1 block text-xs text-dim">watching {d.watchingNow.title}</span>}</Td>
                    <Td className="text-right">{manage && d.signedIn && <Button variant="secondary" size="sm" disabled={actions.busy} aria-label={`Sign out ${d.deviceName || platformLabel[d.platform] || d.platform}`} onClick={() => actions.open("device", d)}>Sign out</Button>}</Td>
                  </Tr>
                ))}
              </tbody>
              <Pager {...devicePage.pager} />
            </Table>
          ) : <p className="text-sm text-muted">No devices.</p>}
        </Card>

        <Card title="Access" actions={can("users.manage") && !deleted && <Link to={`/user-access?user=${user.id}`} className="text-sm text-amber-ink hover:underline">Grant access</Link>}>
          <Entitlements userId={user.id} who={who(user)} items={entitlements.filter(Boolean)} />
        </Card>

        {can("transactions.view") && (
          <Card title="Recent payments" actions={<Link to={`/transactions?userId=${user.id}`} className="text-sm text-amber-ink hover:underline">All payments ({payments.total})</Link>}>
            <p className="mb-3 text-sm text-muted">Net paid: <span className="font-semibold text-text">{rupees(payments.netRevenue)}</span></p>
            {payments.recent.length ? <PaymentsTable items={payments.recent} /> : <p className="text-sm text-muted">No payments.</p>}
          </Card>
        )}

        {!deleted && can(["rewards.view", "rewards.manage"]) && <UserCoins userId={user.id} />}
        {!deleted && can(["rewards.view", "rewards.manage"]) && <UserWallet userId={user.id} />}

        {!deleted && <Card title="Watch history"><WatchHistory userId={user.id} /></Card>}
      </div>
      {actions.dialog}
    </>
  );
}

export default function UserDetail() {
  const { id } = useParams();
  const q = useQuery({ queryKey: ["user", id], queryFn: () => api.users.get(id) });
  return (
    <>
      <Link to="/users" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"><ArrowLeft className="size-4" aria-hidden />Users</Link>
      <QueryState query={q}>{q.data && <Profile key={q.data.user.id} data={q.data} />}</QueryState>
    </>
  );
}
