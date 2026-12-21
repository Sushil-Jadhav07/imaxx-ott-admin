/** The rows of the home, movies, series and kids pages of the apps (/admin/home). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Plus } from "lucide-react";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, Field, Notice, Select, Switch, Table, Td, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { APP_PLATFORMS, HOME_PAGES, ROW_ITEM_LIMIT, ROW_REF, ROW_TYPES } from "@/contracts";
import { PageHead, Tabs } from "@/components/ui";
import { asList, QueryState, useFilters } from "@/components/list";
import { MoveButtons, moved } from "@/components/MoveButtons";
import { RowDialog } from "@/components/home/RowDialog";
import { RowContentDialog } from "@/components/home/RowContentDialog";
import { PagePreview } from "@/components/home/PagePreview";
import { HOME_MESSAGES } from "@/components/home/messages";

const typeLabel = Object.fromEntries(ROW_TYPES);
const platformLabel = Object.fromEntries(APP_PLATFORMS);
const nameOf = (row) => row.title || typeLabel[row.type] || row.type;

function DuplicateDialog({ row, onClose, onDone }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [target, setTarget] = useState(row.page); const [err, setErr] = useState("");
  const copy = useMutation({
    mutationFn: () => api.home.duplicateRow(row.id, target),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["home"] }); toast("Row duplicated"); onClose(); onDone(target); },
    onError: (e) => setErr(errMsg(e, HOME_MESSAGES)),
  });
  return (
    <Dialog open onClose={onClose} title={`Duplicate ${nameOf(row)}`} description="The copy keeps the row's settings and titles."
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={copy.isPending} onClick={() => { setErr(""); copy.mutate(); }}>Duplicate</Button></>}>
      <div className="grid gap-4">
        {err && <Notice tone="bad">{err}</Notice>}
        <Field label="Copy to page">{(p) => <Select {...p} value={target} onChange={setTarget} options={HOME_PAGES.map(([value, label]) => ({ value, label }))} />}</Field>
      </div>
    </Dialog>
  );
}

export default function HomeBuilder() {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast(); const f = useFilters();
  const manage = can("home.manage");
  const screen = HOME_PAGES.some(([k]) => k === f.get("screen")) ? f.get("screen") : "home";
  const [edit, setEdit] = useState(undefined); const [content, setContent] = useState(null); const [copy, setCopy] = useState(null); const [del, setDel] = useState(null); const [preview, setPreview] = useState(false);

  const key = ["home", "rows", screen];
  const q = useQuery({ queryKey: key, queryFn: async () => asList(await api.home.rows(screen)) });
  const rows = q.data ?? [];
  const list = (name) => ({ queryKey: [name, {}], queryFn: async () => asList(await api[name].list()), staleTime: 60_000 });
  const lists = { categories: useQuery(list("categories")), genres: useQuery(list("genres")), languages: useQuery(list("languages")) };

  const refresh = () => qc.invalidateQueries({ queryKey: ["home"] });
  const patch = useMutation({
    mutationFn: ({ id, isActive }) => api.home.updateRow(id, { isActive }),
    onSuccess: (_d, x) => toast(x.isActive ? "Activated" : "Deactivated"),
    onError: (e) => toast(errMsg(e, HOME_MESSAGES), "bad"),
    onSettled: refresh,
  });
  const reorder = useMutation({
    mutationFn: ({ page, next }) => api.home.reorder(page, next.map((x) => x.id)),
    onMutate: ({ page, next }) => qc.setQueryData(["home", "rows", page], next),
    onError: (e) => toast(errMsg(e, HOME_MESSAGES), "bad"),
    onSettled: refresh,
  });

  /** What fills the row: the number of hand-picked titles, or the category / genre / language it follows. */
  const source = (row) => {
    if (ROW_ITEM_LIMIT[row.type]) {
      const hidden = row.items.filter((i) => !i.visibleInApps).length;
      return `${row.items.length} ${row.type === "hero_banner" ? "banner" : "title"}${row.items.length === 1 ? "" : "s"}${hidden ? `, ${hidden} hidden` : ""}`;
    }
    const ref = ROW_REF[row.type];
    if (!ref) return "Automatic";
    return lists[ref[2]].data?.find((x) => x.id === row.config?.[ref[0]])?.name ?? `One ${ref[1].toLowerCase()}`;
  };

  return (
    <>
      <PageHead title="Home builder" sub="The rows each page of the apps shows, top to bottom."
        actions={<>
          <Button variant="secondary" aria-pressed={preview} onClick={() => setPreview((v) => !v)}><Eye className="size-4" aria-hidden />{preview ? "Hide preview" : "Preview"}</Button>
          {manage && <Button onClick={() => setEdit(null)}><Plus className="size-4" aria-hidden />New row</Button>}
        </>} />
      <Tabs label="App page" value={screen} onChange={(v) => f.set("screen", v === "home" ? "" : v)} items={HOME_PAGES} />
      {preview && <PagePreview key={screen} screen={screen} />}
      <QueryState query={q} isEmpty={!rows.length} empty={{ title: "No rows on this page yet", text: "Add the first row." }}>
        <Table caption={`Rows of the ${screen} page`} tableClassName="min-w-[56rem]">
          <THead>{manage && <Th className="w-20">Order</Th>}<Th>Row</Th><Th>Shows</Th><Th>Apps</Th><Th>Schedule</Th><Th>Active</Th><Th><span className="sr-only">Actions</span></Th></THead>
          <tbody>
            {rows.map((row, i) => (
              <Tr key={row.id}>
                {manage && <Td><MoveButtons name={nameOf(row)} index={i} count={rows.length} disabled={reorder.isPending} onMove={(by) => reorder.mutate({ page: screen, next: moved(rows, i, by) })} /></Td>}
                <Td><p className="font-medium">{nameOf(row)}</p><span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-dim"><Badge tone="amber">{typeLabel[row.type] ?? row.type}</Badge>{row.cardStyle} cards, up to {row.maxItems}</span></Td>
                <Td className="text-muted">{source(row)}</Td>
                <Td className="text-muted">{row.platforms.map((p) => platformLabel[p] ?? p).join(", ")}</Td>
                <Td className="text-xs text-muted">
                  {row.startsAt && <span className="block whitespace-nowrap">From {fmtDateTime(row.startsAt)}</span>}
                  {row.endsAt && <span className="block whitespace-nowrap">Until {fmtDateTime(row.endsAt)}</span>}
                  {!row.startsAt && !row.endsAt && "Always"}
                </Td>
                <Td>{manage ? <Switch compact label={`${nameOf(row)} active`} checked={!!row.isActive} disabled={patch.isPending} onChange={(on) => patch.mutate({ id: row.id, isActive: on })} /> : <Badge tone={row.isActive ? "ok" : "neutral"}>{row.isActive ? "active" : "inactive"}</Badge>}</Td>
                <Td className="whitespace-nowrap text-right">
                  {manage && <>
                    {ROW_ITEM_LIMIT[row.type] && <Button variant="secondary" size="sm" className="mr-2" aria-label={`${row.type === "hero_banner" ? "Banners" : "Titles"} of ${nameOf(row)}`} onClick={() => setContent(row)}>{row.type === "hero_banner" ? "Banners" : "Titles"}</Button>}
                    <Button variant="secondary" size="sm" className="mr-2" aria-label={`Edit ${nameOf(row)}`} onClick={() => setEdit(row)}>Edit</Button>
                    <Button variant="secondary" size="sm" className="mr-2" aria-label={`Duplicate ${nameOf(row)}`} onClick={() => setCopy(row)}>Duplicate</Button>
                    <Button variant="danger" size="sm" aria-label={`Delete ${nameOf(row)}`} onClick={() => setDel(row)}>Delete</Button>
                  </>}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </QueryState>
      {/* A new manual row opens its titles or banners straight away: an empty one is not shown in the apps. */}
      {edit !== undefined && <RowDialog key={edit?.id ?? "new"} screen={screen} row={edit} lists={lists} onClose={() => setEdit(undefined)} onCreated={(row) => { if (ROW_ITEM_LIMIT[row.type]) setContent(row); }} />}
      {content && <RowContentDialog key={content.id} row={content} onClose={() => setContent(null)} />}
      {copy && <DuplicateDialog row={copy} onClose={() => setCopy(null)} onDone={(page) => f.set("screen", page === "home" ? "" : page)} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title={`Delete ${del ? nameOf(del) : "row"}?`} description="The row is removed from this page. Movies and series are not deleted." confirmLabel="Delete" danger
        onConfirm={async () => { try { await api.home.removeRow(del.id); } catch (e) { throw new Error(errMsg(e, HOME_MESSAGES), { cause: e }); } refresh(); toast("Deleted"); }} />
    </>
  );
}
