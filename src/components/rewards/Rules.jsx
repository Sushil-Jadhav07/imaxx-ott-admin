/** Diamond, referral, watch-reward and store rules. Reading needs rewards.view; changing needs rewards.manage. Only the fields that changed are sent. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button, ErrorState, Field, Input, Notice, Select, Skeleton, Switch, useToast } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { QUALIFY_ON } from "@/contracts";
import { RULE_FIELDS, rulesChanges, rulesErrors, rulesForm } from "@/lib/communityForm";
import { Card } from "@/components/ui";
import { REWARD_MESSAGES } from "@/components/community/messages";

const TITLES = { referrals: "Referrals", coins: "Diamonds", watch: "Diamonds for watching", store: "My Store" };

function Form({ rules }) {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const manage = can("rewards.manage");
  const [f, setF] = useState(() => rulesForm(rules)); const [errors, setErrors] = useState({}); const [notice, setNotice] = useState("");
  const changes = rulesChanges(rules, f);
  const dirty = Object.keys(changes).length > 0;
  const set = (group, key) => (v) => setF((s) => ({ ...s, [group]: { ...s[group], [key]: v } }));
  const save = useMutation({
    mutationFn: () => api.rewards.saveRules(changes),
    onSuccess: (saved) => { qc.setQueryData(["rewards", "rules"], saved); setF(rulesForm(saved)); setErrors({}); setNotice(""); toast("Rules saved"); },
    onError: (e) => {
      const found = {};
      for (const i of e.details?.issues ?? []) found[Array.isArray(i.path) ? i.path.join(".") : String(i.path)] = i.message;
      setErrors(found); setNotice(Object.keys(found).length ? "Check the marked fields." : errMsg(e, REWARD_MESSAGES));
    },
  });
  const submit = (e) => {
    e.preventDefault(); setNotice("");
    const found = rulesErrors(f); setErrors(found);
    if (Object.keys(found).length) { setNotice("Check the marked fields."); return; }
    save.mutate();
  };
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      {!manage && <Notice tone="info">You can read the rules but not change them. Changing them needs the rewards.manage permission.</Notice>}
      {notice && <Notice tone="bad">{notice}</Notice>}
      <Notice tone="info">Changes apply to future activity. Referrals already rewarded keep their diamonds. (Diamonds were called coins before; balances are the same.)</Notice>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        {Object.entries(RULE_FIELDS).map(([group, fields]) => (
          <Card key={group} title={TITLES[group]}>
            <div className="grid gap-4">
              {fields.map(([key, label, kind, min, max, hint]) => {
                const at = `${group}.${key}`, value = f[group][key];
                if (kind === "bool") return <Switch key={at} label={label} description={hint} checked={value} disabled={!manage} onChange={set(group, key)} />;
                if (kind === "choice") return <Field key={at} label={label} error={errors[at]}>{(p) => <Select {...p} disabled={!manage} value={value} onChange={set(group, key)} options={QUALIFY_ON.map(([v, l]) => ({ value: v, label: l }))} />}</Field>;
                return <Field key={at} label={label} hint={hint ?? `From ${min} to ${max.toLocaleString("en-IN")}`} error={errors[at]}>{(p) => <Input {...p} inputMode={kind === "int" ? "numeric" : "decimal"} disabled={!manage} value={value} onChange={(e) => set(group, key)(e.target.value)} />}</Field>;
              })}
            </div>
          </Card>
        ))}
      </div>
      {manage && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {dirty && <Button variant="ghost" onClick={() => { setF(rulesForm(rules)); setErrors({}); setNotice(""); }}>Discard changes</Button>}
          <Button type="submit" disabled={!dirty} loading={save.isPending}>Save rules</Button>
        </div>
      )}
    </form>
  );
}

export default function Rules() {
  const q = useQuery({ queryKey: ["rewards", "rules"], queryFn: api.rewards.rules });
  if (q.isPending) return <Skeleton className="h-72" />;
  if (q.isError) return <ErrorState message={errMsg(q.error)} onRetry={() => q.refetch()} />;
  // Remount when the saved rules change, so the form shows what the server holds.
  return <Form key={JSON.stringify(q.data)} rules={q.data} />;
}
