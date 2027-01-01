import { Link } from "react-router-dom";
import { Badge, Table, Td, Th, THead, Tr } from "@/ui";
import { fmtDateTime } from "@/lib/client";
import { rupees, userName } from "@/lib/customerForm";
import { PAYMENT_STATUSES } from "@/contracts";
import { PAYMENT_TONE } from "./messages";
import { Pager } from "@/components/list";

export const paymentStatus = Object.fromEntries(PAYMENT_STATUSES);

export function PaymentStatus({ status }) {
  return <Badge tone={PAYMENT_TONE[status] ?? "neutral"}>{paymentStatus[status] ?? status}</Badge>;
}

/** showUser: false on a user's own page. pager: Pager props, drawn as the table's footer. */
export function PaymentsTable({ items, showUser, pager }) {
  return (
    <Table caption="Payments" tableClassName={showUser ? "min-w-[52rem]" : "min-w-[36rem]"}>
      <THead><Th>Date</Th>{showUser && <Th>User</Th>}<Th>For</Th><Th className="text-right">Amount</Th><Th>Status</Th><Th>Invoice</Th></THead>
      <tbody>
        {items.map((t) => (
          <Tr key={t.id}>
            <Td className="whitespace-nowrap"><Link to={`/transactions/${t.id}`} className="font-medium hover:text-amber-ink">{fmtDateTime(t.paidAt ?? t.createdAt)}</Link></Td>
            {showUser && <Td><p>{userName(t.user)}</p>{t.user.name && <p className="text-xs text-dim">{t.user.email}</p>}</Td>}
            <Td><p>{t.item}</p><p className="text-xs text-dim">{t.kind}, {t.purpose}{t.method ? `, ${t.method}` : ""}</p></Td>
            <Td className="whitespace-nowrap text-right font-semibold tabular-nums">{rupees(t.amount)}{t.refunded > 0 && <span className="block text-xs font-normal text-dim">{rupees(t.refunded)} refunded</span>}</Td>
            <Td><PaymentStatus status={t.status} /></Td>
            <Td className="text-muted">{t.invoiceNumber ?? "–"}</Td>
          </Tr>
        ))}
      </tbody>
      {pager && <Pager {...pager} />}
    </Table>
  );
}
