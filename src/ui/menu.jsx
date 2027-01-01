import { ChevronDown, MoreVertical } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "./cn";

/**
 * Row actions behind a ⋮ button. The list is drawn on document.body at a fixed position, so a table's scroll box
 * never clips it; it opens below the button, or above when there is no room. Items: { label, icon, onSelect,
 * disabled, danger, separator } (separator draws a line above the item). Escape closes, arrows move, Tab leaves.
 */
export function KebabMenu({ label, items, className }) {
  const [open, setOpen] = useState(false); const [pos, setPos] = useState(null); const id = useId();
  const btn = useRef(null); const list = useRef(null);
  const shown = items.filter(Boolean);
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = btn.current?.getBoundingClientRect(); const h = list.current?.offsetHeight ?? 0;
      if (!r) return;
      const below = r.bottom + 4 + h <= window.innerHeight - 8;
      setPos({ top: below ? r.bottom + 4 : Math.max(8, r.top - 4 - h), right: Math.max(8, window.innerWidth - r.right) });
    };
    place();
    list.current?.querySelector("[role=menuitem]:not([aria-disabled])")?.focus();
    const away = (e) => { if (!list.current?.contains(e.target) && !btn.current?.contains(e.target)) setOpen(false); };
    const close = () => setOpen(false);
    document.addEventListener("pointerdown", away); window.addEventListener("resize", close); window.addEventListener("scroll", close, true);
    return () => { document.removeEventListener("pointerdown", away); window.removeEventListener("resize", close); window.removeEventListener("scroll", close, true); };
  }, [open]);
  const onKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); btn.current?.focus(); return; }
    if (e.key === "Tab") { setOpen(false); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const els = [...(list.current?.querySelectorAll("[role=menuitem]:not([aria-disabled])") ?? [])]; if (!els.length) return;
    const i = els.indexOf(document.activeElement);
    els[(i + (e.key === "ArrowDown" ? 1 : -1) + els.length) % els.length].focus();
  };
  return (
    <>
      <button ref={btn} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((v) => !v)}
        className={cn("grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-amber/12 hover:text-text", open && "bg-amber/15 text-amber-ink", className)}>
        <MoreVertical className="size-4" aria-hidden />
      </button>
      {open && createPortal(
        <div ref={list} id={id} role="menu" aria-label={label} onKeyDown={onKey} style={pos ? { top: pos.top, right: pos.right } : { visibility: "hidden", top: 0, right: 0 }}
          className="fixed z-[60] w-52 rounded-xl border border-line bg-surface-2 p-1.5 shadow-pop animate-[imaxx-pop_.14s_ease-out]">
          {shown.map((it) => (
            <div key={it.label}>
              {it.separator && <div role="separator" className="my-1.5 h-px bg-line" />}
              <button type="button" role="menuitem" aria-disabled={it.disabled || undefined} onClick={() => { if (it.disabled) return; setOpen(false); it.onSelect?.(); }}
                className={cn("flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm transition-colors focus-visible:outline-none [&>svg]:size-4 [&>svg]:shrink-0",
                  it.disabled ? "cursor-default text-dim" : it.danger ? "text-bad hover:bg-bad/12 focus-visible:bg-bad/12" : "text-text/90 hover:bg-amber/12 focus-visible:bg-amber/12 [&>svg]:text-muted")}>
                {it.icon}{it.label}
              </button>
            </div>
          ))}
        </div>, document.body)}
    </>
  );
}

/** Button + popup list of actions, built from divs. Escape closes, arrow keys move, Tab leaves. */
export function Menu({ trigger, items, align = "right", className }) {
  const [open, setOpen] = useState(false); const id = useId();
  const root = useRef(null); const btn = useRef(null); const list = useRef(null);
  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    // The button can wrap to either side of the screen: open towards the side with room.
    if (list.current?.getBoundingClientRect().left < 8) Object.assign(list.current.style, { left: "0", right: "auto" });
    list.current?.querySelector("[role=menuitem]")?.focus();
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const onKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setOpen(false); btn.current?.focus(); return; }
    if (e.key === "Tab") { setOpen(false); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const els = [...(list.current?.querySelectorAll("[role=menuitem]") ?? [])]; if (!els.length) return;
    const i = els.indexOf(document.activeElement);
    els[e.key === "Home" ? 0 : e.key === "End" ? els.length - 1 : (i + (e.key === "ArrowDown" ? 1 : -1) + els.length) % els.length].focus();
  };
  const itemCls = "flex w-full items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm text-text/90 transition-colors hover:bg-amber/12 hover:text-text focus-visible:bg-amber/12 focus-visible:outline-none";
  return (
    <div ref={root} className={cn("relative", className)} onKeyDown={onKey}>
      <button ref={btn} type="button" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((v) => !v)}
        className="inline-flex h-10 items-center gap-2 rounded-lg bg-amber px-4 text-sm font-semibold text-on-amber shadow-sm transition-colors hover:bg-amber-hover">
        {trigger}<ChevronDown aria-hidden className={cn("size-4 transition-transform duration-150", open && "rotate-180")} />
      </button>
      {open && (
        <div ref={list} id={id} role="menu" className={cn("absolute top-full z-50 mt-2 min-w-52 rounded-xl border border-line bg-surface-2 p-1.5 shadow-pop animate-[imaxx-pop_.14s_ease-out]", align === "right" ? "right-0" : "left-0")}>
          {items.map((it) => it.href
            ? <a key={it.label} role="menuitem" href={it.href} onClick={() => setOpen(false)} className={itemCls}>{it.icon}{it.label}</a>
            : <button key={it.label} type="button" role="menuitem" aria-disabled={it.disabled || undefined} onClick={() => { if (it.disabled) return; setOpen(false); it.onSelect?.(); }}
                className={cn(itemCls, it.disabled && "cursor-default text-dim hover:bg-transparent hover:text-dim")}>{it.icon}{it.label}{it.hint && <span className="ml-auto pl-4 text-xs text-dim">{it.hint}</span>}</button>)}
        </div>
      )}
    </div>
  );
}
