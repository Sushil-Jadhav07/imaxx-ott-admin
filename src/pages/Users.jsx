/** App users (/admin/users): search, filters, CSV export. */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Badge, Field, Input, Select, Table, Td, Th, THead, Tr } from "@/ui";
import { api, fmtDate, fmtDateTime, useStaff } from "@/lib/client";
import { dayEnd, dayStart, userName } from "@/lib/customerForm";
import { today } from "@/lib/download";
import { DEVICE_PLATFORMS, USER_SORTS, USER_STATUSES } from "@/contracts";
import { PageHead } from "@/components/ui";
import { asList, PAGE_SIZE, Pager, QueryState, SearchBox, useFilters } from "@/components/list";
import { DownloadButton } from "@/components/DownloadButton";
import { STATUS_TONE, USER_MESSAGES } from "@/components/users/messages";

const LIMIT = PAGE_SIZE;
const statusLabel = Object.fromEntries(USER_STATUSES);
const platformLabel = Object.fromEntries(DEVICE_PLATFORMS);
const options = (pairs) => pairs.map(([value, label]) => ({ value, label }));

export default function Users() {
  const { can } = useStaff(); const f = useFilters();
  const filters = { q: f.get("q"), status: f.get("status"), plan: f.get("plan"), platform: f.get("platform"), from: dayStart(f.get("from")), to: dayEnd(f.get("to")), sort: f.get("sort") };
  const query = { ...filters, page: f.page, limit: LIMIT };
  const q = useQuery({ queryKey: ["users", query], queryFn: () => api.users.list(query), placeholderData: keepPreviousData });
  const plans = useQuery({ queryKey: ["plans"], queryFn: async () => asList(await api.plans.list()), enabled: can("plans.manage") });
  const items = q.data?.items ?? [];
  const filtered = ["q", "status", "plan", "platform", "from", "to"].some((k) => f.get(k));
  const filter = (k, label, all, choices) => <Select variant="filter" aria-label={label} value={f.get(k)} onChange={(v) => f.set(k, v)} options={[{ value: "", label: all }, ...choices]} />;
  const date = (k, label) => <Field label={label} className="w-40">{(p) => <Input {...p} type="date" value={f.get(k)} onChange={(e) => f.set(k, e.target.value)} />}</Field>;
  return (
    <>
      <PageHead title="Users" sub="People who use the apps." actions={<DownloadButton fetchFile={() => api.users.export(filters)} filename={`users-${today()}.csv`} messages={USER_MESSAGES}>Export CSV</DownloadButton>} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SearchBox label="Name, email, phone or id" value={f.get("q")} onChange={(v) => f.set("q", v)} />
        {filter("status", "Status", "All except deleted", options(USER_STATUSES))}
        {filter("plan", "Plan", "With or without a plan", [{ value: "any", label: "Has a plan" }, { value: "none", label: "No plan" }, ...(plans.data ?? []).map((p) => ({ value: p.id, label: p.name }))])}
        {filter("platform", "Signed in on", "Any platform", options(DEVICE_PLATFORMS))}
        {date("from", "Signed up from")}
        {date("to", "Signed up until")}
        <Select variant="filter" aria-label="Sort" prefix="Sort" value={f.get("sort") || "newest"} onChange={(v) => f.set("sort", v === "newest" ? "" : v)} options={options(USER_SORTS)} />
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={filtered ? { title: "No users match", text: "Change the search or the filters." } : { title: "No users yet", text: "They appear here after signing up in the apps." }}>
        <Table caption="Users" tableClassName="min-w-[52rem]">
          <THead><Th>User</Th><Th>Status</Th><Th>Plan</Th><Th>Devices</Th><Th>Signed up</Th><Th>Last sign-in</Th></THead>
          <tbody>
            {items.map((u) => (
              <Tr key={u.id}>
                <Td><Link to={`/users/${u.id}`} className="font-medium hover:text-amber-ink">{userName(u)}</Link><p className="text-xs text-dim">{[u.name && u.email, (u.name || u.email) && u.phone].filter(Boolean).join(", ")}</p></Td>
                <Td><Badge tone={STATUS_TONE[u.status] ?? "neutral"}>{statusLabel[u.status] ?? u.status}</Badge></Td>
                <Td className="text-muted">{u.subscription ? <>{u.subscription.planName}{u.subscription.endsAt && <span className="block text-xs text-dim">until {fmtDate(u.subscription.endsAt)}</span>}</> : "No plan"}</Td>
                <Td className="text-muted">{u.activeDevices}{u.platforms.length > 0 && <span className="block text-xs text-dim">{u.platforms.map((p) => platformLabel[p] ?? p).join(", ")}</span>}</Td>
                <Td className="whitespace-nowrap text-muted">{fmtDate(u.createdAt)}</Td>
                <Td className="whitespace-nowrap text-muted">{fmtDateTime(u.lastLoginAt) || "Never"}</Td>
              </Tr>
            ))}
          </tbody>
          <Pager page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
        </Table>
      </QueryState>
    </>
  );
}
