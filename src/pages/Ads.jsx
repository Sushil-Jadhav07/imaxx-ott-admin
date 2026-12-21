/** Ads on/off and ad units per app platform (/admin/ads/settings). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, Field, Input, Notice, Switch, Table, Td, Textarea, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { adsConfig, adsErrors, adsForm, removesAds } from "@/lib/adsForm";
import { AD_PLATFORMS } from "@/contracts";
import { PageHead } from "@/components/ui";
import { asList, QueryState } from "@/components/list";
import { useFormErrors } from "@/components/useFormErrors";

const FIELDS = ["enabled", "appId", "bannerUnitId", "interstitialUnitId", "clientId", "slotIds", "vastTagUrl", "preroll", "midrollEveryMinutes", "postroll", "interstitialEveryNScreens"];
const KEY = ["ads"];
const KNOWN = ["admob", "adsense", "ima", "preroll", "midrollEveryMinutes", "postroll", "interstitialEveryNScreens"];

function PlatformDialog({ platform, label, setting, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [v, setV] = useState(() => adsForm(setting));
  const [confirm, setConfirm] = useState(false);
  const form = useFormErrors({ fields: FIELDS, messages: {} });
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  const body = () => ({ enabled: v.enabled, config: adsConfig(v, setting?.config) });
  const save = useMutation({
    mutationFn: () => api.ads.save(platform, body()),
    onSuccess: () => { qc.invalidateQueries({ queryKey: KEY }); toast(`${label} ad settings saved`); onClose(); },
    onError: form.fromServer,
  });
  const submit = (e) => {
    e.preventDefault(); form.clear();
    if (!form.check(adsErrors(v))) return;
    if (removesAds(setting, v.enabled, body().config)) setConfirm(true);
    else save.mutate();
  };
  const input = (k, name, props = {}, hint) => <Field label={name} hint={hint} error={form.errors[k]}>{(p) => <Input {...p} {...props} value={v[k]} onChange={(e) => set(k)(e.target.value)} />}</Field>;
  const others = Object.keys(setting?.config ?? {}).filter((k) => !KNOWN.includes(k));
  const group = "grid gap-4 rounded-lg border border-line p-3 sm:grid-cols-2";
  return (
    <>
      <Dialog open onClose={onClose} title={`${label} ads`} description="Ads are shown only to users without an ad-free plan." className="w-[min(40rem,calc(100vw-2rem))]"
        footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="ads-form" loading={save.isPending}>Save</Button></>}>
        <form id="ads-form" onSubmit={submit} noValidate className="grid gap-4">
          {form.notice && <Notice tone="bad">{form.notice}</Notice>}
          <Switch label="Ads enabled" description={`Show ads in the ${label} app`} checked={v.enabled} onChange={set("enabled")} />
          <fieldset className={group}><legend className="px-1 text-sm font-semibold">AdMob</legend>
            {input("appId", "App id")}
            {input("bannerUnitId", "Banner unit id")}
            {input("interstitialUnitId", "Interstitial unit id")}
            {input("interstitialEveryNScreens", "Interstitial every N screens", { inputMode: "numeric" })}
          </fieldset>
          <fieldset className={group}><legend className="px-1 text-sm font-semibold">AdSense</legend>
            {input("clientId", "Client id")}
            <Field label="Slot ids" hint="One per line, as name=id" error={form.errors.slotIds}>{(p) => <Textarea {...p} value={v.slotIds} onChange={(e) => set("slotIds")(e.target.value)} />}</Field>
          </fieldset>
          <fieldset className={group}><legend className="px-1 text-sm font-semibold">Video ads (IMA)</legend>
            <div className="sm:col-span-2">{input("vastTagUrl", "VAST tag URL", { placeholder: "https://…" })}</div>
            {input("midrollEveryMinutes", "Mid-roll every N minutes", { inputMode: "numeric" }, "Empty = no mid-roll setting")}
            <div className="grid content-start gap-3">
              <Switch label="Pre-roll" description="Before the video starts" checked={v.preroll} onChange={set("preroll")} />
              <Switch label="Post-roll" description="After the video ends" checked={v.postroll} onChange={set("postroll")} />
            </div>
          </fieldset>
          {others.length > 0 && <p className="text-xs text-dim">Other settings on this platform are kept as they are: {others.join(", ")}.</p>}
        </form>
      </Dialog>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title={`Change ${label} ads?`} description="This switches ads off or removes settings the app uses now." confirmLabel="Save changes" danger
        onConfirm={async () => { try { await save.mutateAsync(); } catch (e) { throw new Error(errMsg(e), { cause: e }); } }} />
    </>
  );
}

export default function Ads() {
  const { can } = useStaff(); const manage = can("ads.manage");
  const [edit, setEdit] = useState(null);
  const q = useQuery({ queryKey: KEY, queryFn: async () => asList(await api.ads.settings()) });
  const settings = q.data ?? [];
  const of = (platform) => settings.find((s) => s.platform === platform);
  return (
    <>
      <PageHead title="Ads" sub="Turn ads on or off and set the ad units for each app." />
      {/* Never "empty": every platform the API accepts can be set up, saved before or not. */}
      <QueryState query={q}>
        <Table caption="Ad settings by platform">
          <THead><Th>Platform</Th><Th>Ads</Th><Th>Set up</Th><Th>Last changed</Th><Th><span className="sr-only">Actions</span></Th></THead>
          <tbody>
            {AD_PLATFORMS.map(([platform, label]) => {
              const s = of(platform);
              const parts = [s?.config?.admob && "AdMob", s?.config?.adsense && "AdSense", s?.config?.ima && "video ads"].filter(Boolean);
              return (
                <Tr key={platform}>
                  <Td className="font-medium">{label}</Td>
                  <Td><Badge tone={s?.enabled ? "ok" : "neutral"}>{s?.enabled ? "on" : "off"}</Badge></Td>
                  <Td className="text-muted">{parts.join(", ") || "Nothing yet"}</Td>
                  <Td className="whitespace-nowrap text-muted">{fmtDateTime(s?.updatedAt) || "–"}</Td>
                  <Td className="text-right">{manage && <Button variant="secondary" size="sm" aria-label={`Set up ${label} ads`} onClick={() => setEdit([platform, label])}>Edit</Button>}</Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </QueryState>
      {edit && <PlatformDialog key={edit[0]} platform={edit[0]} label={edit[1]} setting={of(edit[0])} onClose={() => setEdit(null)} />}
    </>
  );
}
