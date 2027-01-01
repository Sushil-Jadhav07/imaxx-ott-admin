/** Payments, renewals, failures and refunds (/admin/transactions). Amounts are rupees including GST. */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { Button, Field, Input, Select } from "@/ui";
import { api } from "@/lib/client";
import { dayEnd, dayStart, rupees } from "@/lib/customerForm";
import { today } from "@/lib/download";
import { ENTITLEMENT_KINDS, PAYMENT_PURPOSES, PAYMENT_STATUSES } from "@/contracts";
import { PageHead } from "@/components/ui";
import { PAGE_SIZE, QueryState, SearchBox, useFilters } from "@/components/list";
import { DownloadButton } from "@/components/DownloadButton";
import { PaymentsTable } from "@/components/users/PaymentsTable";
import { PAYMENT_MESSAGES } from "@/components/users/messages";

const LIMIT = PAGE_SIZE;
const options = (pairs) => pairs.map(([value, label]) => ({ value, label }));

export default function Transactions() {
  const f = useFilters();
  const filters = { q: f.get("q"), userId: f.get("userId"), status: f.get("status"), kind: f.get("kind"), purpose: f.get("purpose"), from: dayStart(f.get("from")), to: dayEnd(f.get("to")) };
  const query = { ...filters, page: f.page, limit: LIMIT };
  const q = useQuery({ queryKey: ["transactions", query], queryFn: () => api.transactions.list(query), placeholderData: keepPreviousData });
  const items = q.data?.items ?? [];
  const filtered = Object.values(filters).some(Boolean);
  const filter = (k, label, all, choices) => <Select variant="filter" aria-label={label} value={f.get(k)} onChange={(v) => f.set(k, v)} options={[{ value: "", label: all }, ...choices]} />;
  const date = (k, label) => <Field label={label} className="w-40">{(p) => <Input {...p} type="date" value={f.get(k)} onChange={(e) => f.set(k, e.target.value)} />}</Field>;
  return (
    <>
      <PageHead title="Transactions" sub="Payments, newest first. Amounts are in rupees and include GST."
        actions={<DownloadButton fetchFile={() => api.transactions.export(filters)} filename={`transactions-${today()}.csv`} messages={PAYMENT_MESSAGES}>Export CSV</DownloadButton>} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SearchBox label="Email, invoice or Razorpay id" value={f.get("q")} onChange={(v) => f.set("q", v)} />
        {filter("status", "Status", "All statuses", options(PAYMENT_STATUSES))}
        {filter("kind", "Type", "All types", options(ENTITLEMENT_KINDS))}
        {filter("purpose", "Purpose", "Any purpose", options(PAYMENT_PURPOSES))}
        {date("from", "From")}
        {date("to", "Until")}
        {filters.userId && <Button variant="secondary" onClick={() => f.set("userId", "")}>One user&apos;s payments<X className="size-4" aria-label="Show all users" /></Button>}
      </div>
      {q.data && <p className="mb-3 text-sm text-muted">{q.data.total} payment{q.data.total === 1 ? "" : "s"} · Net revenue (paid minus refunded): <span className="font-semibold text-text">{rupees(q.data.netRevenue)}</span></p>}
      <QueryState query={q} isEmpty={!items.length} empty={filtered ? { title: "No payments match", text: "Change the search or the filters." } : { title: "No payments yet", text: "They appear here once users pay." }}>
        <PaymentsTable items={items} showUser pager={{ page: f.page, limit: LIMIT, total: q.data?.total, onPage: (p) => f.set("page", p) }} />
      </QueryState>
    </>
  );
}
