/** My Store: scratch cards viewers buy with diamonds. Reading needs rewards.view or rewards.manage; changing needs rewards.manage. */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Gem, Gift, LayoutGrid, Pencil, Plus, Power, Truck, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, Field, Input, KebabMenu, Notice, Select, Switch, Table, Td, Textarea, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { rupees } from "@/lib/customerForm";
import { PRIZE_STATUSES, PRIZE_TYPES } from "@/contracts";
import { Card, PageHead, Stat, Tabs } from "@/components/ui";
import { PAGE_SIZE, Pager, QueryState, SearchBox, asList, useFilters } from "@/components/list";
import { ImageField } from "@/components/ImageField";
import { MoveButtons, moved } from "@/components/MoveButtons";

const KEY = ["store"];
const MESSAGES = {
  CARDS_REQUIRED: "Set all 4 cards before switching this item on.",
  FOUR_CARDS: "An item has exactly 4 cards.",
  PRIZE_STATUS: "That step is not possible for this prize any more. The list was reloaded.",
  ORDER_MISMATCH: "The list changed in the meantime. It was reloaded; try the move again.",
};
const typeLabel = Object.fromEntries(PRIZE_TYPES);
const statusLabel = Object.fromEntries(PRIZE_STATUSES);
const STATUS_TONE = { to_ship: "warn", awaiting_address: "info", shipped: "amber", delivered: "ok", cancelled: "neutral" };
const prizeText = (p) => (p.prizeType === "cashback" ? `${rupees(p.value)} cashback` : p.prizeType === "diamonds" ? `${Number(p.value).toLocaleString("en-IN")} diamonds` : p.prizeType === "coupon" ? `Coupon ${p.couponCode}` : typeLabel[p.prizeType] ?? p.prizeType);

/* ───────────── Store items ───────────── */

function ItemDialog({ item, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [v, setV] = useState({ name: item?.name ?? "", priceDiamonds: item ? String(item.priceDiamonds) : "", description: item?.description ?? "", imageUrl: item?.imageUrl ?? "" });
  const [err, setErr] = useState("");
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  const save = useMutation({
    mutationFn: () => {
      const body = { name: v.name.trim(), priceDiamonds: Number(v.priceDiamonds), description: v.description.trim() || null, imageUrl: v.imageUrl || null };
      return item ? api.store.updateCategory(item.id, body) : api.store.createCategory(body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: KEY }); toast(item ? "Saved" : "Item added. Now set its 4 cards."); onClose(); },
    onError: (e) => setErr(errMsg(e, MESSAGES)),
  });
  const submit = (e) => {
    e.preventDefault(); setErr("");
    if (v.name.trim().length < 2) return setErr("Enter a name, e.g. “500 Diamonds”.");
    if (!/^\d+$/.test(v.priceDiamonds) || Number(v.priceDiamonds) < 1) return setErr("Enter the price in diamonds (a whole number above 0).");
    save.mutate();
  };
  return (
    <Dialog open onClose={onClose} title={item ? `Edit ${item.name}` : "New store item"} description={item ? "A new price applies to new purchases only." : "It starts switched off. Set its 4 cards, then switch it on."}
      className="w-[min(40rem,calc(100vw-2rem))]"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="store-item" loading={save.isPending}>{item ? "Save changes" : "Add item"}</Button></>}>
      <form id="store-item" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
        {err && <Notice tone="bad" className="sm:col-span-2">{err}</Notice>}
        <div className="grid content-start gap-4">
          <Field label="Name">{(p) => <Input {...p} autoFocus maxLength={80} placeholder="500 Diamonds" value={v.name} onChange={(e) => set("name")(e.target.value)} />}</Field>
          <Field label="Price (diamonds)" hint="What a set of 4 scratch cards costs">{(p) => <Input {...p} inputMode="numeric" placeholder="500" value={v.priceDiamonds} onChange={(e) => set("priceDiamonds")(e.target.value)} />}</Field>
          <Field label="Description (optional)">{(p) => <Textarea {...p} rows={2} maxLength={300} placeholder="Win up to ₹100 cashback" value={v.description} onChange={(e) => set("description")(e.target.value)} />}</Field>
        </div>
        <ImageField variant="tile" label="Picture (optional)" kind="thumbnail" value={v.imageUrl} onChange={set("imageUrl")} />
      </form>
    </Dialog>
  );
}

const blankCard = (i) => ({ label: "", prizeType: i === 3 ? "nothing" : "cashback", value: "", couponCode: "", imageUrl: "", stock: "" });
const toCardForm = (c) => ({ label: c.label, prizeType: c.prizeType, value: c.value == null ? "" : String(c.value), couponCode: c.couponCode ?? "", imageUrl: c.imageUrl ?? "", stock: c.stock == null ? "" : String(c.stock) });

function CardsDialog({ item, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [cards, setCards] = useState(() => [0, 1, 2, 3].map((i) => (item.cards[i] ? toCardForm(item.cards[i]) : blankCard(i))));
  const [err, setErr] = useState("");
  const coupons = useQuery({ queryKey: ["coupons", { status: "active" }], queryFn: async () => asList(await api.coupons.list({ status: "active" })) });
  const couponOptions = (coupons.data ?? []).filter((c) => c.isActive !== false).map((c) => ({ value: c.code, label: c.code }));
  const set = (i, patch) => setCards((list) => list.map((c, n) => (n === i ? { ...c, ...patch } : c)));
  const save = useMutation({
    mutationFn: () => api.store.setCards(item.id, cards.map((c) => ({
      label: c.label.trim(), prizeType: c.prizeType,
      ...(["cashback", "diamonds"].includes(c.prizeType) && { value: Number(c.value) }),
      ...(c.prizeType === "coupon" && { couponCode: c.couponCode }),
      imageUrl: c.imageUrl || null, stock: c.stock === "" ? null : Number(c.stock),
    }))),
    onSuccess: () => { qc.invalidateQueries({ queryKey: KEY }); toast("Cards saved"); onClose(); },
    onError: (e) => setErr(errMsg(e, MESSAGES)),
  });
  const submit = (e) => {
    e.preventDefault(); setErr("");
    for (const [i, c] of cards.entries()) {
      const at = `Card ${i + 1}`;
      if (!c.label.trim()) return setErr(`${at}: enter the text the card shows when scratched, e.g. “₹50 cashback”.`);
      if (["cashback", "diamonds"].includes(c.prizeType) && !(/^\d+$/.test(c.value) && Number(c.value) > 0)) return setErr(`${at}: enter how much (${c.prizeType === "cashback" ? "rupees" : "diamonds"}).`);
      if (c.prizeType === "coupon" && !c.couponCode) return setErr(`${at}: choose a coupon.`);
      if (c.stock !== "" && !/^\d+$/.test(c.stock)) return setErr(`${at}: stock is a whole number, or empty for unlimited.`);
    }
    save.mutate();
  };
  return (
    <Dialog open onClose={onClose} title={`Cards: ${item.name}`} description="Every buyer gets these 4 cards in a new random order and scratches one. Set what each card gives."
      className="w-[min(52rem,calc(100vw-2rem))]"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="store-cards" loading={save.isPending}>Save cards</Button></>}>
      <form id="store-cards" onSubmit={submit} noValidate className="grid gap-3">
        {err && <Notice tone="bad">{err}</Notice>}
        <Notice tone="info">Cashback goes to the viewer's IMAXX wallet and pays at checkout. Gifts: the winner sends an address and you ship them (see Prizes). Stock: how many more can be won; leave empty for unlimited.</Notice>
        {cards.map((c, i) => (
          <div key={i} className="grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-[6.5rem_minmax(0,1fr)]">
            <ImageField label={`Picture ${i + 1}`} kind="photo" value={c.imageUrl} onChange={(imageUrl) => set(i, { imageUrl })} />
            <div className="grid content-start gap-3 sm:grid-cols-2">
              <Field label={`Card ${i + 1}: what it shows`}>{(p) => <Input {...p} maxLength={80} placeholder={c.prizeType === "nothing" ? "Better luck next time" : "₹50 cashback"} value={c.label} onChange={(e) => set(i, { label: e.target.value })} />}</Field>
              <Field label="Prize">{(p) => <Select {...p} value={c.prizeType} onChange={(prizeType) => set(i, { prizeType })} options={PRIZE_TYPES.map(([value, label]) => ({ value, label }))} />}</Field>
              {["cashback", "diamonds"].includes(c.prizeType) && <Field label={c.prizeType === "cashback" ? "Cashback (₹)" : "Diamonds"}>{(p) => <Input {...p} inputMode="numeric" value={c.value} onChange={(e) => set(i, { value: e.target.value })} />}</Field>}
              {c.prizeType === "coupon" && (
                <Field label="Coupon" hint={coupons.isError ? "Coupons could not be loaded." : couponOptions.length ? "The winner sees this code" : "Create an active coupon first (Coupons page)."}>
                  {(p) => <Select {...p} value={c.couponCode} onChange={(couponCode) => set(i, { couponCode })} placeholder="Choose a coupon" options={couponOptions} />}
                </Field>
              )}
              {c.prizeType !== "nothing" && <Field label="Stock (optional)" hint={item.cards[i] ? `Won ${item.cards[i].wonCount} so far` : "Empty = unlimited"}>{(p) => <Input {...p} inputMode="numeric" placeholder="Unlimited" value={c.stock} onChange={(e) => set(i, { stock: e.target.value })} />}</Field>}
            </div>
          </div>
        ))}
      </form>
    </Dialog>
  );
}

function Items({ manage }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const q = useQuery({ queryKey: [...KEY, "categories"], queryFn: async () => asList(await api.store.categories()) });
  const items = q.data ?? [];
  const [edit, setEdit] = useState(undefined); const [cardsOf, setCardsOf] = useState(null); const [del, setDel] = useState(null);
  const patch = useMutation({
    mutationFn: ({ id, ...b }) => api.store.updateCategory(id, b),
    onSuccess: (_d, x) => toast(x.isActive ? "Switched on: shown in the apps" : "Switched off"),
    onError: (e) => toast(errMsg(e, MESSAGES), "bad"),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
  const reorder = useMutation({
    mutationFn: (next) => api.store.reorder(next.map((x) => x.id)),
    onMutate: (next) => qc.setQueryData([...KEY, "categories"], next),
    onError: (e) => toast(errMsg(e, MESSAGES), "bad"),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
  return (
    <>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-3xl text-sm text-muted">Each item is a set of 4 scratch cards bought with diamonds. Viewers earn diamonds by watching and by referrals (rules under Rewards & referrals → Rules).</p>
        {manage && <Button onClick={() => setEdit(null)}><Plus className="size-4" aria-hidden />New item</Button>}
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={{ title: "No store items yet", text: "Add the first one, e.g. “500 Diamonds”." }}>
        <ol className="grid gap-3">
          {items.map((it, i) => (
            <li key={it.id} className="grid gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
              <div className="flex flex-wrap items-center gap-3">
                {it.imageUrl ? <img src={it.imageUrl} alt="" className="h-12 w-20 rounded-md object-cover" /> : <span aria-hidden className="grid h-12 w-20 place-items-center rounded-md bg-surface-3 text-dim"><Gem className="size-5" /></span>}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{it.name} <span className="ml-1 font-normal text-muted">· {Number(it.priceDiamonds).toLocaleString("en-IN")} diamonds</span></p>
                  <p className="text-xs text-dim">{it.stats.purchases} bought · {Number(it.stats.diamondsSpent).toLocaleString("en-IN")} diamonds spent</p>
                </div>
                {!it.ready && <Badge tone="warn">cards missing</Badge>}
                {manage
                  ? <Switch compact label={`${it.name} on`} checked={it.isActive} disabled={patch.isPending} onChange={(on) => patch.mutate({ id: it.id, isActive: on })} />
                  : <Badge tone={it.isActive ? "ok" : "neutral"}>{it.isActive ? "on" : "off"}</Badge>}
                {manage && <MoveButtons name={it.name} index={i} count={items.length} disabled={reorder.isPending} onMove={(by) => reorder.mutate(moved(items, i, by))} />}
                {manage && <KebabMenu label={`Actions for ${it.name}`} items={[
                  { label: "Set the 4 cards", icon: <LayoutGrid aria-hidden />, onSelect: () => setCardsOf(it) },
                  { label: "Edit details", icon: <Pencil aria-hidden />, onSelect: () => setEdit(it) },
                  { label: it.isActive ? "Switch off" : "Switch on", icon: <Power aria-hidden />, disabled: patch.isPending, onSelect: () => patch.mutate({ id: it.id, isActive: !it.isActive }) },
                  { label: "Delete", icon: <Trash2 aria-hidden />, danger: true, separator: true, onSelect: () => setDel(it) },
                ]} />}
              </div>
              <ul className="grid gap-2 sm:grid-cols-4">
                {[0, 1, 2, 3].map((n) => {
                  const c = it.cards[n];
                  return (
                    <li key={n} className={`rounded-lg border px-3 py-2 text-sm ${c ? "border-line-soft bg-surface-2/40" : "border-dashed border-line text-dim"}`}>
                      {c ? <>
                        <p className="truncate font-medium">{c.label}</p>
                        <p className="truncate text-xs text-muted">{prizeText(c)}{c.stock != null && ` · ${c.stock} left`}</p>
                      </> : <p>Card {n + 1} not set</p>}
                    </li>
                  );
                })}
              </ul>
              {manage && !it.ready && <Button size="sm" variant="secondary" className="justify-self-start" onClick={() => setCardsOf(it)}>Set the 4 cards</Button>}
            </li>
          ))}
        </ol>
      </QueryState>
      {edit !== undefined && <ItemDialog key={edit?.id ?? "new"} item={edit} onClose={() => setEdit(undefined)} />}
      {cardsOf && <CardsDialog key={cardsOf.id} item={cardsOf} onClose={() => setCardsOf(null)} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title={`Delete ${del?.name}?`} description="Cards viewers already bought keep working. This cannot be undone." confirmLabel="Delete" danger
        onConfirm={async () => { try { await api.store.removeCategory(del.id); } catch (e) { throw new Error(errMsg(e, MESSAGES), { cause: e }); } qc.invalidateQueries({ queryKey: KEY }); toast("Item deleted"); }} />
    </>
  );
}

/* ───────────── Prizes ───────────── */

function ShipDialog({ prize, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [tracking, setTracking] = useState(prize.tracking ?? ""); const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => api.store.updatePrize(prize.id, { status: "shipped", tracking: tracking.trim() || null }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: KEY }); toast("Marked shipped. The winner was notified."); onClose(); },
    onError: (e) => setErr(errMsg(e, MESSAGES)),
  });
  return (
    <Dialog open onClose={onClose} title="Mark as shipped" description={`${prize.prize?.label} for ${prize.delivery?.name ?? prize.user.email}. The winner gets a notification with the tracking.`}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={save.isPending} onClick={() => save.mutate()}>Mark shipped</Button></>}>
      <div className="grid gap-3">
        {err && <Notice tone="bad">{err}</Notice>}
        <Field label="Tracking (optional)" hint="Courier and number, e.g. “DTDC 1234567”">{(p) => <Input {...p} autoFocus maxLength={200} value={tracking} onChange={(e) => setTracking(e.target.value)} />}</Field>
      </div>
    </Dialog>
  );
}

function Prizes({ manage }) {
  const qc = useQueryClient(); const { toast } = useToast(); const f = useFilters();
  const [page, setPage] = useState(1); const [ship, setShip] = useState(null); const [confirm, setConfirm] = useState(null);
  const query = { status: f.get("status"), type: f.get("type"), q: f.get("q"), page, limit: PAGE_SIZE };
  const q = useQuery({ queryKey: [...KEY, "prizes", query], queryFn: () => api.store.prizes(query), placeholderData: keepPreviousData });
  const items = q.data?.items ?? [];
  const move = useMutation({
    mutationFn: ({ id, status }) => api.store.updatePrize(id, { status }),
    onSuccess: (_d, x) => toast(x.status === "delivered" ? "Marked delivered" : "Cancelled"),
    onError: (e) => toast(errMsg(e, MESSAGES), "bad"),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-3 rounded-2xl border border-line bg-surface p-4">
        <SearchBox label="Search winners by email, name or phone" className="sm:w-auto sm:flex-1 [&_input]:bg-surface-2" value={f.get("q")} onChange={(v) => { setPage(1); f.set("q", v); }} />
        <Select variant="filter" aria-label="Status" className="[&_button]:bg-surface-2" value={f.get("status")} onChange={(v) => { setPage(1); f.set("status", v); }}
          options={[{ value: "", label: "All prizes" }, ...PRIZE_STATUSES.map(([value, label]) => ({ value, label }))]} />
        <Select variant="filter" aria-label="Prize" className="[&_button]:bg-surface-2" value={f.get("type")} onChange={(v) => { setPage(1); f.set("type", v); }}
          options={[{ value: "", label: "Every kind" }, ...PRIZE_TYPES.filter(([k]) => k !== "nothing").map(([value, label]) => ({ value, label }))]} />
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={{ title: "No prizes here", text: "Prizes appear when viewers scratch their cards." }}>
        <Table caption="Prizes won" className="rounded-2xl bg-surface" tableClassName="min-w-[56rem]">
          <THead><Th className="pl-4">Won</Th><Th>Winner</Th><Th>Prize</Th><Th>Status</Th><Th>Deliver to</Th><Th className="w-14"><span className="sr-only">Actions</span></Th></THead>
          <tbody>
            {items.map((p) => {
              const d = p.delivery;
              const acts = manage && [
                p.prizeStatus === "to_ship" && { label: "Mark shipped", icon: <Truck aria-hidden />, onSelect: () => setShip(p) },
                ["to_ship", "shipped"].includes(p.prizeStatus) && { label: "Mark delivered", icon: <Gift aria-hidden />, onSelect: () => move.mutate({ id: p.id, status: "delivered" }) },
                ["awaiting_address", "to_ship", "shipped"].includes(p.prizeStatus) && { label: "Cancel", icon: <Trash2 aria-hidden />, danger: true, separator: true, onSelect: () => setConfirm(p) },
              ].filter(Boolean);
              return (
                <Tr key={p.id}>
                  <Td className="whitespace-nowrap pl-4 text-muted">{fmtDateTime(p.scratchedAt)}</Td>
                  <Td><p className="font-medium">{p.user.name ?? "—"}</p><p className="text-xs text-dim">{p.user.email ?? p.user.phone}</p></Td>
                  <Td><p className="font-medium">{p.prize?.label}</p><p className="text-xs text-dim">{p.category.name}{p.prize?.couponCode ? ` · ${p.prize.couponCode}` : ""}</p></Td>
                  <Td><Badge tone={STATUS_TONE[p.prizeStatus] ?? "neutral"}>{statusLabel[p.prizeStatus] ?? p.prizeStatus}</Badge>{p.tracking && <p className="mt-1 text-xs text-dim">{p.tracking}</p>}</Td>
                  <Td className="max-w-[18rem] text-xs text-muted">{d ? <>{d.name} · {d.phone}<br />{[d.line1, d.line2, d.city, d.state, d.pincode].filter(Boolean).join(", ")}</> : <span className="text-dim">{p.prize?.type === "gift" ? "Waiting for the winner" : "—"}</span>}</Td>
                  <Td className="pr-4 text-right">{acts?.length > 0 && <KebabMenu label={`Actions for ${p.prize?.label}`} items={acts} />}</Td>
                </Tr>
              );
            })}
          </tbody>
          <Pager page={page} limit={PAGE_SIZE} total={q.data?.total} onPage={setPage} />
        </Table>
      </QueryState>
      {ship && <ShipDialog key={ship.id} prize={ship} onClose={() => setShip(null)} />}
      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} title="Cancel this prize?" description="The winner keeps seeing it as cancelled. Nothing is refunded automatically." confirmLabel="Cancel prize" danger
        onConfirm={async () => { try { await move.mutateAsync({ id: confirm.id, status: "cancelled" }); } catch (e) { throw new Error(errMsg(e, MESSAGES), { cause: e }); } }} />
    </>
  );
}

/* ───────────── Overview ───────────── */

function Overview() {
  const q = useQuery({ queryKey: [...KEY, "stats"], queryFn: api.store.stats });
  const d = q.data;
  return (
    <QueryState query={q} isEmpty={false}>
      {d && (
        <div className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Cards bought" value={Number(d.purchases).toLocaleString("en-IN")} />
            <Stat label="Diamonds spent" value={Number(d.diamondsSpent).toLocaleString("en-IN")} />
            <Stat label="Cashback given" value={rupees(d.cashbackGiven)} />
            <Stat label="Gifts to deliver" value={Number(d.giftsToDeliver).toLocaleString("en-IN")} />
          </div>
          <Card title="Prizes won by kind">
            {Object.keys(d.prizesByType).length
              ? <ul className="flex flex-wrap gap-2">{Object.entries(d.prizesByType).map(([k, n]) => <li key={k}><Badge tone={k === "nothing" ? "neutral" : "amber"}>{typeLabel[k] ?? k}: {n}</Badge></li>)}</ul>
              : <p className="text-sm text-muted">Nothing scratched yet.</p>}
          </Card>
        </div>
      )}
    </QueryState>
  );
}

const TABS = [["items", "Store items"], ["prizes", "Prizes"], ["overview", "Overview"]];

export default function Store() {
  const { can } = useStaff(); const f = useFilters();
  const manage = can("rewards.manage");
  const tab = TABS.some(([k]) => k === f.get("tab")) ? f.get("tab") : "items";
  return (
    <>
      <PageHead title="My Store" sub="Scratch cards viewers buy with diamonds, and the prizes they win." />
      {!manage && <Notice tone="info" className="mb-4">You can read this page but not change anything. Changing it needs the rewards.manage permission.</Notice>}
      <Tabs label="My Store sections" value={tab} onChange={(t) => f.setMany({ tab: t === "items" ? "" : t, status: "", type: "", q: "" })} items={TABS} />
      {tab === "items" && <Items manage={manage} />}
      {tab === "prizes" && <Prizes manage={manage} />}
      {tab === "overview" && <Overview />}
    </>
  );
}
