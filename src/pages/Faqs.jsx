/** Help-centre FAQs (/admin/faqs). Reading needs support.view or faqs.manage; adding, editing, hiding, ordering and deleting need faqs.manage. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, Field, Input, Notice, Switch, Textarea, useToast } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { Card, PageHead } from "@/components/ui";
import { asList, QueryState } from "@/components/list";
import { MoveButtons, moved } from "@/components/MoveButtons";
import { useFormErrors } from "@/components/useFormErrors";
import { SupportTabs } from "@/components/support/SupportTabs";
import { FAQ_MESSAGES } from "@/components/support/messages";

const KEY = ["faqs"];
const FIELDS = ["category", "question", "answer", "isActive"];
const text = (v) => String(v ?? "").trim();

function FaqDialog({ faq, categories, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [v, setV] = useState({ category: faq?.category ?? "", question: faq?.question ?? "", answer: faq?.answer ?? "", isActive: faq?.isActive ?? true });
  const form = useFormErrors({ fields: FIELDS, messages: FAQ_MESSAGES });
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  const save = useMutation({
    mutationFn: () => {
      const body = { category: text(v.category), question: text(v.question), answer: text(v.answer), isActive: v.isActive };
      if (!faq) return api.faqs.create(body);
      const changes = Object.fromEntries(Object.entries(body).filter(([k, x]) => x !== faq[k]));
      return Object.keys(changes).length ? api.faqs.update(faq.id, changes) : faq;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: KEY }); toast(faq ? "FAQ saved" : "FAQ added"); onClose(); },
    onError: form.fromServer,
  });
  const submit = (e) => {
    e.preventDefault(); form.clear();
    const err = {};
    if (!text(v.category)) err.category = "Enter a category, for example Payments.";
    if (!text(v.question)) err.question = "Enter the question.";
    if (!text(v.answer)) err.answer = "Enter the answer.";
    if (form.check(err)) save.mutate();
  };
  return (
    <Dialog open onClose={onClose} title={faq ? "Edit FAQ" : "New FAQ"} className="w-[min(40rem,calc(100vw-2rem))]"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="faq-form" loading={save.isPending}>Save</Button></>}>
      <form id="faq-form" onSubmit={submit} noValidate className="grid gap-4">
        {form.notice && <Notice tone="bad">{form.notice}</Notice>}
        <Field label="Category" hint="The apps group questions by category" error={form.errors.category}>
          {(p) => <><Input {...p} list="faq-categories" autoFocus value={v.category} onChange={(e) => set("category")(e.target.value)} /><datalist id="faq-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist></>}
        </Field>
        <Field label="Question" error={form.errors.question}>{(p) => <Input {...p} value={v.question} onChange={(e) => set("question")(e.target.value)} />}</Field>
        <Field label="Answer" error={form.errors.answer}>{(p) => <Textarea {...p} rows={6} value={v.answer} onChange={(e) => set("answer")(e.target.value)} />}</Field>
        <Switch label="Visible in the apps" description="Turn off to hide it without deleting it" checked={v.isActive} onChange={set("isActive")} />
      </form>
    </Dialog>
  );
}

export default function Faqs() {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const manage = can("faqs.manage");
  const [edit, setEdit] = useState(undefined); const [del, setDel] = useState(null);
  const q = useQuery({ queryKey: KEY, queryFn: async () => asList(await api.faqs.list()) });
  const items = q.data ?? [];
  const categories = [...new Set(items.map((x) => x.category))];
  const refresh = () => qc.invalidateQueries({ queryKey: KEY });
  const patch = useMutation({
    mutationFn: ({ id, isActive }) => api.faqs.update(id, { isActive }),
    onSuccess: (_d, x) => toast(x.isActive ? "Visible in the apps" : "Hidden from the apps"),
    onError: (e) => toast(errMsg(e, FAQ_MESSAGES), "bad"),
    onSettled: refresh,
  });
  // Every id goes in the request, in the new order.
  const reorder = useMutation({
    mutationFn: (next) => api.faqs.reorder(next.map((x) => x.id)),
    onMutate: (next) => qc.setQueryData(KEY, next),
    onError: (e) => toast(errMsg(e, FAQ_MESSAGES), "bad"),
    onSettled: refresh,
  });
  return (
    <>
      <PageHead title="FAQs" sub="The help centre in the apps, in the order shown there." actions={manage && <Button onClick={() => setEdit(null)}><Plus className="size-4" aria-hidden />New FAQ</Button>} />
      <SupportTabs />
      {!manage && <Notice tone="info" className="mb-4">You can read the FAQs but not change them. Changing them needs the faqs.manage permission.</Notice>}
      <QueryState query={q} isEmpty={!items.length} empty={{ title: "No FAQs yet", text: manage ? "Add the first question." : "None have been added." }}>
        <ul className="grid gap-3">
          {items.map((faq, i) => (
            <li key={faq.id}>
              <Card className="p-4">
                <div className="flex flex-wrap items-start gap-3">
                  {manage && <MoveButtons name={faq.question} index={i} count={items.length} disabled={reorder.isPending} onMove={(by) => reorder.mutate(moved(items, i, by))} />}
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2"><Badge tone="amber">{faq.category}</Badge>{!faq.isActive && <Badge>hidden</Badge>}</p>
                    <p className="mt-1.5 font-semibold">{faq.question}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{faq.answer}</p>
                  </div>
                  {manage && (
                    <div className="flex items-center gap-2">
                      <Switch compact label={`${faq.question} visible`} checked={!!faq.isActive} disabled={patch.isPending} onChange={(on) => patch.mutate({ id: faq.id, isActive: on })} />
                      <Button size="sm" variant="secondary" aria-label={`Edit ${faq.question}`} onClick={() => setEdit(faq)}>Edit</Button>
                      <Button size="sm" variant="danger" aria-label={`Delete ${faq.question}`} onClick={() => setDel(faq)}>Delete</Button>
                    </div>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </QueryState>
      {edit !== undefined && <FaqDialog key={edit?.id ?? "new"} faq={edit} categories={categories} onClose={() => setEdit(undefined)} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Delete this FAQ?" description={del?.question} confirmLabel="Delete" danger
        onConfirm={async () => { try { await api.faqs.remove(del.id); } catch (e) { throw new Error(errMsg(e, FAQ_MESSAGES), { cause: e }); } refresh(); toast("Deleted"); }} />
    </>
  );
}
