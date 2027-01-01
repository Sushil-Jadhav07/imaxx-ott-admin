/** A user's subscriptions, rentals and purchases, with revoke. */
import { useIsMutating, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, EmptyState, statusTone, Table, Td, Th, THead, Tr, useToast } from "@/ui";
import { Pager, usePage } from "@/components/list";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { USER_MESSAGES } from "./messages";

const nameOf = (e) => e.plan?.name || e.title?.title || e.kind;

/** who: name and contact of the user, shown in the confirm dialog. */
export function Entitlements({ userId, who, items }) {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const [target, setTarget] = useState(null);
  const pg = usePage(items);
  const key = ["user-action", userId];
  const busy = useIsMutating({ mutationKey: key }) > 0;
  const revoke = useMutation({
    mutationKey: key,
    mutationFn: ({ id, note }) => api.users.revoke(userId, id, note),
    onSettled: () => { qc.invalidateQueries({ queryKey: ["user", userId] }); qc.invalidateQueries({ queryKey: ["users"] }); },
  });
  if (!items.length) return <EmptyState title="No access yet">No subscription, rental or purchase.</EmptyState>;
  const manage = can("users.manage");
  return (
    <>
      <Table caption="Subscriptions, rentals and purchases">
        <THead><Th>Access</Th><Th>Period</Th><Th>Status</Th><Th>Source</Th><Th><span className="sr-only">Actions</span></Th></THead>
        <tbody>
          {pg.rows.map((e) => (
            <Tr key={e.id}>
              <Td><p className="font-medium">{nameOf(e)}</p><p className="text-xs text-dim">{e.kind}{e.note ? `, ${e.note}` : ""}</p></Td>
              <Td className="whitespace-nowrap text-xs text-muted"><span className="block">From {fmtDateTime(e.startsAt)}</span><span className="block">{e.endsAt ? `Until ${fmtDateTime(e.endsAt)}` : "No end date"}</span></Td>
              <Td><Badge tone={e.inForce ? "ok" : statusTone(e.status)}>{e.status}</Badge>{e.inForce && <span className="mt-1 block text-xs text-dim">in force</span>}</Td>
              <Td className="text-muted">{e.source}</Td>
              <Td className="text-right">{manage && (e.inForce || e.status === "active") && <Button variant="danger" size="sm" disabled={busy} aria-label={`Revoke ${nameOf(e)}`} onClick={() => setTarget(e)}>Revoke</Button>}</Td>
            </Tr>
          ))}
        </tbody>
        <Pager {...pg.pager} />
      </Table>
      <ConfirmDialog open={!!target} onClose={() => setTarget(null)} title={target ? `Revoke ${nameOf(target)}?` : "Revoke"} danger confirmLabel="Revoke access"
        description={target ? `${who} loses this ${target.kind} now, including downloads it allowed. This cannot be undone: access can only be granted again as a new entry.` : undefined}
        optionalReason reasonLabel="Note (optional)" reasonMaxLength={300}
        onConfirm={async (note) => {
          try { await revoke.mutateAsync({ id: target.id, note }); } catch (e) { throw new Error(errMsg(e, USER_MESSAGES), { cause: e }); }
          toast("Access revoked");
        }} />
    </>
  );
}
