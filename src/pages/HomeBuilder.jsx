/** The rows of the home, movies, series and kids pages of the apps (/admin/home). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Copy, ListOrdered, Pencil, Plus, Power, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, Field, KebabMenu, Notice, Segmented, Select, Switch, Table, Td, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { APP_PLATFORMS, HOME_PAGES, RANK_DAYS, ROW_ITEM_LIMIT, ROW_REF, ROW_SORTS, ROW_TYPES } from "@/contracts";
import { isHandPicked, isRanked } from "@/lib/homeForm";
import { PageHead } from "@/components/ui";
import { asList, Pager, QueryState, useFilters, usePage } from "@/components/list";
import { MoveButtons, moved } from "@/components/MoveButtons";
import { RowDialog } from "@/components/home/RowDialog";
import { RowContentDialog } from "@/components/home/RowContentDialog";
import { PagePreview } from "@/components/home/PagePreview";
import { HOME_MESSAGES } from "@/components/home/messages";

const typeLabel = Object.fromEntries(ROW_TYPES);
const platformLabel = Object.fromEntries(APP_PLATFORMS);
const nameOf = (row) => row.title || typeLabel[row.type] || row.type;
const sortLabel = Object.fromEntries(ROW_SORTS);
/** Rows the app fills from the viewer's own history or list. */
const PERSONAL = ["continue_watching", "watchlist"];
const dayMonth = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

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

/** Copies every row of this page to another page, one after another (each copy keeps its settings and titles). */
function CopyPageDialog({ screen, rows, onClose, onDone }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const others = HOME_PAGES.filter(([k]) => k !== screen);
  const [target, setTarget] = useState(others[0][0]); const [done, setDone] = useState(0); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const run = async () => {
    setErr(""); setBusy(true); setDone(0);
    try {
      for (const [n, row] of rows.entries()) { await api.home.duplicateRow(row.id, target); setDone(n + 1); }
      toast(`${rows.length} ${rows.length === 1 ? "row" : "rows"} copied`); onClose(); onDone(target);
    } catch (e) { setErr(errMsg(e, HOME_MESSAGES)); } finally { setBusy(false); qc.invalidateQueries({ queryKey: ["home"] }); }
  };
  const label = Object.fromEntries(HOME_PAGES);
  return (
    <Dialog open onClose={busy ? () => {} : onClose} title={`Copy the ${label[screen]} page`} description={`All ${rows.length} rows are added to the end of the page you choose. Rows already there stay.`}
      footer={<><Button variant="ghost" disabled={busy} onClick={onClose}>Cancel</Button><Button loading={busy} onClick={run}>{busy ? `Copying ${done} of ${rows.length}…` : "Copy rows"}</Button></>}>
      <div className="grid gap-4">
        {err && <Notice tone="bad">{err}{done > 0 && ` ${done} of ${rows.length} rows were copied before this.`}</Notice>}
        <Field label="Copy to page">{(p) => <Select {...p} disabled={busy} value={target} onChange={setTarget} options={others.map(([value, l]) => ({ value, label: l }))} />}</Field>
      </div>
    </Dialog>
  );
}

export default function HomeBuilder() {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast(); const f = useFilters();
  const manage = can("home.manage");
  const screen = HOME_PAGES.some(([k]) => k === f.get("screen")) ? f.get("screen") : "home";
  const [edit, setEdit] = useState(undefined); const [content, setContent] = useState(null); const [copy, setCopy] = useState(null); const [del, setDel] = useState(null); const [copyPage, setCopyPage] = useState(false);

  const key = ["home", "rows", screen];
  const q = useQuery({ queryKey: key, queryFn: async () => asList(await api.home.rows(screen)) });
  const rows = q.data ?? [];
  const pg = usePage(rows);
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

  /** What fills the row: hand-picked titles, the viewer's own list, or the category / genre / language it follows and how. */
  const source = (row) => {
    if (isRanked(row.type, row.config?.mode)) {
      const days = Object.fromEntries(RANK_DAYS)[String(row.config?.days ?? 7)];
      const lang = row.config?.languageId && lists.languages.data?.find((x) => x.id === row.config.languageId)?.name;
      return ["Most watched", days?.toLowerCase(), row.config?.type === "movie" ? "movies" : row.config?.type === "series" ? "series" : null, lang, row.maxItems && `up to ${row.maxItems}`].filter(Boolean).join(" · ");
    }
    if (ROW_ITEM_LIMIT[row.type]) {
      const hidden = row.items.filter((i) => !i.visibleInApps).length;
      return `${row.items.length} ${row.type === "hero_banner" ? "banner" : "title"}${row.items.length === 1 ? "" : "s"}${hidden ? `, ${hidden} hidden` : ""}`;
    }
    if (PERSONAL.includes(row.type)) return "Filled for each viewer";
    const ref = ROW_REF[row.type];
    const followed = ref && (lists[ref[2]].data?.find((x) => x.id === row.config?.[ref[0]])?.name ?? `One ${ref[1].toLowerCase()}`);
    return [followed, sortLabel[row.config?.sort], row.maxItems && `up to ${row.maxItems}`].filter(Boolean).join(" · ") || "Automatic";
  };
  const apps = (row) => (!row.platforms?.length || row.platforms.length >= APP_PLATFORMS.length ? "All apps" : row.platforms.map((p) => platformLabel[p] ?? p).join(", "));
  const schedule = (row) => (!row.startsAt && !row.endsAt ? null : [row.startsAt && `From ${dayMonth(row.startsAt)}`, row.endsAt && `until ${dayMonth(row.endsAt)}`].filter(Boolean).join(" · "));
  const actions = (row, i) => [
    { label: "Edit row", icon: <Pencil aria-hidden />, onSelect: () => setEdit(row) },
    isHandPicked(row) && { label: row.type === "hero_banner" ? "Choose banners" : "Choose titles", icon: <ListOrdered aria-hidden />, onSelect: () => setContent(row) },
    { label: "Duplicate or copy to page", icon: <Copy aria-hidden />, onSelect: () => setCopy(row) },
    { label: "Move up", icon: <ArrowUp aria-hidden />, disabled: reorder.isPending || i === 0, onSelect: () => reorder.mutate({ page: screen, next: moved(rows, i, -1) }) },
    { label: "Move down", icon: <ArrowDown aria-hidden />, disabled: reorder.isPending || i === rows.length - 1, onSelect: () => reorder.mutate({ page: screen, next: moved(rows, i, 1) }) },
    { label: row.isActive ? "Deactivate" : "Activate", icon: <Power aria-hidden />, disabled: patch.isPending, onSelect: () => patch.mutate({ id: row.id, isActive: !row.isActive }) },
    { label: "Delete row", icon: <Trash2 aria-hidden />, danger: true, separator: true, onSelect: () => setDel(row) },
  ];

  return (
    <>
      <PageHead title="Home builder" sub="The rows each page of the apps shows, top to bottom."
        actions={manage && <>
          <Button variant="secondary" disabled={!rows.length} onClick={() => setCopyPage(true)}><Copy className="size-4" aria-hidden />Copy to page</Button>
          <Button onClick={() => setEdit(null)}><Plus className="size-4" aria-hidden />New row</Button>
        </>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="text-[13px] font-medium text-muted">App page</span>
        <Segmented label="App page" value={screen} onChange={(v) => f.set("screen", v === "home" ? "" : v)} options={HOME_PAGES.map(([value, label]) => ({ value, label }))} />
      </div>
      <div className="grid items-start gap-4 2xl:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
        <QueryState query={q} isEmpty={!rows.length} empty={{ title: "No rows on this page yet", text: "Add the first row." }}>
          <Table caption={`Rows of the ${screen} page`} tableClassName="min-w-[48rem]">
            <THead>{manage && <Th className="w-24">Order</Th>}<Th>Row</Th><Th>Shows</Th><Th>Apps</Th><Th>Schedule</Th><Th className="w-20">Active</Th><Th className="w-12"><span className="sr-only">Actions</span></Th></THead>
            <tbody>
              {pg.rows.map((row, j) => {
                const i = pg.offset + j; // position on the whole page of the app
                const when = schedule(row);
                return (
                  <Tr key={row.id} className={row.isActive ? "" : "[&>td]:opacity-60"}>
                    {manage && <Td><MoveButtons name={nameOf(row)} index={i} count={rows.length} disabled={reorder.isPending} onMove={(by) => reorder.mutate({ page: screen, next: moved(rows, i, by) })} /></Td>}
                    <Td><p className="font-semibold">{nameOf(row)}</p><Badge tone="amber" className="mt-1">{typeLabel[row.type] ?? row.type}</Badge></Td>
                    <Td className="text-xs text-amber-ink/90">{source(row)}</Td>
                    <Td className="text-xs text-muted">{apps(row)}</Td>
                    <Td className={`text-xs ${when ? "text-info" : "text-muted"}`}>{when ?? "Always"}</Td>
                    <Td>{manage ? <Switch compact label={`${nameOf(row)} active`} checked={!!row.isActive} disabled={patch.isPending} onChange={(on) => patch.mutate({ id: row.id, isActive: on })} /> : <Badge tone={row.isActive ? "ok" : "neutral"}>{row.isActive ? "active" : "inactive"}</Badge>}</Td>
                    <Td className="text-right">{manage && <KebabMenu label={`Actions for ${nameOf(row)}`} items={actions(row, i)} />}</Td>
                  </Tr>
                );
              })}
            </tbody>
            <Pager {...pg.pager} />
          </Table>
        </QueryState>
        <div className="xl:sticky xl:top-20"><PagePreview key={screen} screen={screen} compact /></div>
      </div>
      {/* A new manual row opens its titles or banners straight away: an empty one is not shown in the apps. */}
      {edit !== undefined && <RowDialog key={edit?.id ?? "new"} screen={screen} row={edit} lists={lists} onClose={() => setEdit(undefined)} onCreated={(row) => { if (isHandPicked(row)) setContent(row); }} />}
      {content && <RowContentDialog key={content.id} row={content} onClose={() => setContent(null)} />}
      {copy && <DuplicateDialog row={copy} onClose={() => setCopy(null)} onDone={(page) => f.set("screen", page === "home" ? "" : page)} />}
      {copyPage && <CopyPageDialog screen={screen} rows={rows} onClose={() => setCopyPage(false)} onDone={(page) => f.set("screen", page === "home" ? "" : page)} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title={`Delete ${del ? nameOf(del) : "row"}?`} description="The row is removed from this page. Movies and series are not deleted." confirmLabel="Delete" danger
        onConfirm={async () => { try { await api.home.removeRow(del.id); } catch (e) { throw new Error(errMsg(e, HOME_MESSAGES), { cause: e }); } refresh(); toast("Deleted"); }} />
    </>
  );
}
