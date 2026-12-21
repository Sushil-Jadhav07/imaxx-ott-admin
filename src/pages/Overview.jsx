/** The dashboard, then the catalogue counts: `total` of GET /admin/titles with limit=1, per type and status. */
import { useQueries } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { buttonClass, Skeleton, Table, Td, Th, THead, Tr } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { TITLE_STATUSES } from "@/contracts";
import { Card } from "@/components/ui";
import AnalyticsOverview from "@/components/AnalyticsOverview";

const TYPES = [["movie", "Movies"], ["series", "Series"]];
const COLUMNS = ["", ...TITLE_STATUSES];
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "All");
const link = (type, status) => `/content?type=${type}${status ? `&status=${status}` : ""}`;

function Counts() {
  const cells = TYPES.flatMap(([type]) => COLUMNS.map((status) => ({ type, status })));
  const results = useQueries({ queries: cells.map(({ type, status }) => ({ queryKey: ["titles", "count", type, status], queryFn: () => api.titles.list({ type, status, limit: 1 }) })) });
  const failed = results.find((r) => r.isError);
  const at = (type, status) => results[cells.findIndex((c) => c.type === type && c.status === status)];
  return (
    <Card title="Catalogue">
      {failed && <p role="alert" className="mb-3 text-sm text-bad">Some counts could not be loaded: {errMsg(failed.error)} <button type="button" className="underline" onClick={() => results.forEach((r) => r.isError && r.refetch())}>Try again</button></p>}
      <Table caption="Number of titles by type and status" tableClassName="min-w-[32rem]">
        <THead><Th>Type</Th>{COLUMNS.map((s) => <Th key={s} className="text-right">{cap(s)}</Th>)}</THead>
        <tbody>
          {TYPES.map(([type, label]) => (
            <Tr key={type}>
              <Td className="font-medium">{label}</Td>
              {COLUMNS.map((status) => {
                const r = at(type, status);
                const total = r.data?.total;
                return (
                  <Td key={status} className="text-right">
                    {r.isPending ? <Skeleton className="ml-auto h-7 w-10" />
                      : <Link to={link(type, status)} aria-label={`${total ?? "Unknown number of"} ${cap(status).toLowerCase()} ${label.toLowerCase()}`} className="inline-block min-w-8 font-display text-3xl tabular-nums hover:text-amber-ink">{total ?? "?"}</Link>}
                  </Td>
                );
              })}
            </Tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

export default function Overview() {
  const { can } = useStaff();
  const links = [
    can("content.view") && ["/content?type=movie", "Movies"],
    can("content.view") && ["/content?type=series", "Series"],
    can("content.view") && ["/media", "Media library and uploads"],
    can(["categories.manage", "content.view"]) && ["/categories", "Categories"],
    can("staff.view") && ["/staff", "Staff"],
    ["/account", "My account and 2FA"],
  ].filter(Boolean);
  return (
    <>
      <AnalyticsOverview />
      <div className="mt-4 grid grid-cols-1 gap-4">
        {can("content.view") && <Counts />}
        <Card title="Go to">
          <ul className="flex flex-wrap gap-2">{links.map(([to, label]) => <li key={to}><Link to={to} className={buttonClass("secondary", "md")}>{label}</Link></li>)}</ul>
        </Card>
      </div>
    </>
  );
}
