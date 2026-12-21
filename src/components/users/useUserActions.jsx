/**
 * Block, unblock, sign out, reset PIN and delete. Every one goes through a confirm dialog that names the user,
 * and while any request for this user is running all of them are disabled.
 */
import { useIsMutating, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ConfirmDialog, Switch, useToast } from "@/ui";
import { api, errMsg } from "@/lib/client";
import { who } from "@/lib/customerForm";
import { USER_MESSAGES } from "./messages";

const count = (n, noun) => `${n} ${noun}${n === 1 ? "" : "s"}`;

function actions(user, device, stopAutoRenew) {
  const name = who(user);
  const deviceName = device && (device.deviceName || device.platform);
  return {
    block: {
      title: `Block ${name}?`, confirmLabel: "Block user", danger: true, requireReason: true, reasonMaxLength: 300,
      description: `${name} is signed out on every device, playback stops and they cannot sign in until unblocked.`,
      call: (reason) => api.users.block(user.id, { reason, stopAutoRenew }),
      done: (d) => `Blocked. Signed out ${count(d.signedOutDevices, "device")}.`,
    },
    unblock: {
      title: `Unblock ${name}?`, confirmLabel: "Unblock",
      description: `${name} can sign in again. Auto-renewal stopped by the block is not restarted.`,
      call: () => api.users.unblock(user.id), done: () => "Unblocked",
    },
    signOut: {
      title: `Sign ${name} out everywhere?`, confirmLabel: "Sign out everywhere", danger: true,
      description: `${name} is signed out on every device. They can sign in again with their details.`,
      call: () => api.users.signOut(user.id), done: (d) => `Signed out ${count(d.signedOutDevices, "device")}.`,
    },
    device: {
      title: `Sign out ${deviceName}?`, confirmLabel: "Sign out device", danger: true,
      description: `${name} is signed out on this device (${deviceName}) only.`,
      call: () => api.users.signOutDevice(user.id, device.id), done: () => "Device signed out",
    },
    resetPin: {
      title: `Remove the parental PIN of ${name}?`, confirmLabel: "Remove PIN", danger: true,
      description: "Locked profiles open without a PIN until the user sets a new one in the app.",
      call: () => api.users.resetPin(user.id), done: () => "Parental PIN removed",
    },
    remove: {
      title: `Delete ${name}?`, confirmLabel: "Delete user", danger: true, requireReason: true, reasonMaxLength: 300,
      description: `This removes the profiles, watch history, downloads, devices and contact details of ${name}, ends their access and cancels auto-renewal. Payments and invoices are kept. This cannot be undone.`,
      call: (reason) => api.users.remove(user.id, reason), done: () => "User deleted",
    },
  };
}

export function useUserActions(user) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [ask, setAsk] = useState(null); const [stopAutoRenew, setStopAutoRenew] = useState(true);
  const key = ["user-action", user.id];
  const busy = useIsMutating({ mutationKey: key }) > 0;
  const run = useMutation({
    mutationKey: key,
    mutationFn: (call) => call(),
    onSettled: () => { qc.invalidateQueries({ queryKey: ["user", user.id] }); qc.invalidateQueries({ queryKey: ["users"] }); },
  });
  const current = ask && actions(user, ask.device, stopAutoRenew)[ask.type];
  const open = (type, device) => { setStopAutoRenew(true); setAsk({ type, device }); };
  const dialog = (
    <ConfirmDialog open={!!ask} onClose={() => setAsk(null)} title={current?.title ?? ""} description={current?.description} confirmLabel={current?.confirmLabel} danger={current?.danger}
      requireReason={current?.requireReason} reasonMaxLength={current?.reasonMaxLength}
      onConfirm={async (reason) => {
        let result;
        try { result = await run.mutateAsync(() => current.call(reason)); } catch (e) { throw new Error(errMsg(e, USER_MESSAGES), { cause: e }); }
        toast(current.done(result));
      }}>
      {ask?.type === "block" && <Switch label="Stop auto-renewal" description="At the end of the period already paid for" checked={stopAutoRenew} onChange={setStopAutoRenew} />}
    </ConfirmDialog>
  );
  return { open, busy, dialog };
}
