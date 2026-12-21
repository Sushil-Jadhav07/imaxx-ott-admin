/** One payment: details, invoice PDF and refund (POST /admin/transactions/{id}/refund, real money). */
import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button, ConfirmDialog, Field, Input, Switch, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { refundable, refundProblem, remaining, rupees, who } from "@/lib/customerForm";
import { Card, PageHead } from "@/components/ui";
import { QueryState } from "@/components/list";
import { DownloadButton } from "@/components/DownloadButton";
import { PaymentStatus } from "@/components/users/PaymentsTable";
import { PAYMENT_MESSAGES } from "@/components/users/messages";

/** A refund that failed on the way may still have gone through: never suggest simply trying again. */
function refundError(e) {
  if (PAYMENT_MESSAGES[e.code]) return PAYMENT_MESSAGES[e.code];
  if (e.status === 0 || e.status >= 500 || e.code === "UNEXPECTED_RESPONSE") return `The result is unknown. Close this, reload the payment and check Razorpay before trying again. (${errMsg(e)})`;
  return errMsg(e);
}

function Payment({ tx }) {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const [open, setOpen] = useState(false); const [amount, setAmount] = useState(""); const [revokeAccess, setRevokeAccess] = useState(true);
  const max = remaining(tx);
  const key = ["refund", tx.id];
  const busy = useIsMutating({ mutationKey: key }) > 0;
  const refund = useMutation({
    mutationKey: key,
    mutationFn: (body) => api.transactions.refund(tx.id, body),
    onSettled: () => { qc.invalidateQueries({ queryKey: ["transaction", tx.id] }); qc.invalidateQueries({ queryKey: ["transactions"] }); qc.invalidateQueries({ queryKey: ["user", tx.user.id] }); },
  });
  const start = () => { setAmount(String(max)); setRevokeAccess(true); setOpen(true); };
  const problem = refundProblem(amount, max);
  const shown = problem ? "the amount below" : rupees(Number(amount));
  const rows = [
    ["User", <>{can("users.view") ? <Link to={`/users/${tx.user.id}`} className="text-amber-ink hover:underline">{who(tx.user)}</Link> : who(tx.user)}</>],
    ["For", `${tx.item} (${tx.kind}, ${tx.purpose})`],
    ["Amount", rupees(tx.amount)], ["GST included", rupees(tx.tax)], ["Discount", rupees(tx.discount)], ["Refunded", rupees(tx.refunded)],
    ["Method", tx.method ?? "–"], ["Created", fmtDateTime(tx.createdAt)], ["Paid", fmtDateTime(tx.paidAt) || "–"],
    ...(tx.failureReason ? [["Failure reason", tx.failureReason]] : []),
    ["Invoice number", tx.invoiceNumber ?? "–"], ["Razorpay payment", tx.razorpayPaymentId ?? "–"], ["Razorpay order", tx.razorpayOrderId ?? "–"], ["Razorpay subscription", tx.razorpaySubscriptionId ?? "–"],
    ["Payment id", tx.id],
  ];
  return (
    <>
      <PageHead title={`${rupees(tx.amount)} · ${tx.item}`} sub={fmtDateTime(tx.paidAt ?? tx.createdAt)}
        actions={<>
          {tx.hasInvoice && <DownloadButton fetchFile={() => api.transactions.invoice(tx.id)} filename={`invoice-${(tx.invoiceNumber ?? tx.id).replace(/[^A-Za-z0-9-]+/g, "-")}.pdf`} messages={PAYMENT_MESSAGES}>Download invoice</DownloadButton>}
          {can("refunds.manage") && refundable(tx) && <Button variant="danger" disabled={busy} loading={busy} onClick={start}>Refund</Button>}
        </>} />
      <Card title="Payment" actions={<PaymentStatus status={tx.status} />}>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>
      </Card>
      <ConfirmDialog open={open} onClose={() => setOpen(false)} title={`Refund ${who(tx.user)}?`} danger confirmLabel={problem ? "Refund" : `Refund ${shown}`}
        description={`${shown[0].toUpperCase()}${shown.slice(1)} is sent back to ${who(tx.user)} through Razorpay, for “${tx.item}” (invoice ${tx.invoiceNumber ?? "none"}). It reaches them in 5 to 7 working days. This cannot be undone.`}
        requireReason reasonMaxLength={200}
        onConfirm={async (reason) => {
          if (problem) throw new Error(problem);
          // The amount is always sent, so what is refunded is exactly what this dialog showed.
          try { await refund.mutateAsync({ amount: Number(amount), reason, revokeAccess }); } catch (e) { throw new Error(refundError(e), { cause: e }); }
          toast(`Refund of ${rupees(Number(amount))} started`);
        }}>
        <Field label="Amount to refund (₹)" hint={`Up to ${rupees(max)}`} error={problem || undefined}>{(p) => <Input {...p} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />}</Field>
        <Switch label="End the access it paid for" description="Also removes its downloads and stops auto-renewal" checked={revokeAccess} onChange={setRevokeAccess} />
      </ConfirmDialog>
    </>
  );
}

export default function TransactionDetail() {
  const { id } = useParams();
  const q = useQuery({ queryKey: ["transaction", id], queryFn: () => api.transactions.get(id) });
  return (
    <>
      <Link to="/transactions" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"><ArrowLeft className="size-4" aria-hidden />Transactions</Link>
      <QueryState query={q}>{q.data && <Payment key={q.data.id} tx={q.data} />}</QueryState>
    </>
  );
}
