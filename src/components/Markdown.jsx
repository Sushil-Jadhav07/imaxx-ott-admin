/** Renders the Markdown of a content page. Built from React elements only, so page text can never run as code. */
import { parseMarkdown } from "@/lib/markdown";

function Inline({ nodes }) {
  return nodes.map((n, i) => {
    if (n.t === "text") return n.v;
    if (n.t === "code") return <code key={i} className="rounded bg-surface-3 px-1 py-0.5 text-[0.9em]">{n.v}</code>;
    if (n.t === "strong") return <strong key={i}><Inline nodes={n.c} /></strong>;
    if (n.t === "em") return <em key={i}><Inline nodes={n.c} /></em>;
    return <a key={i} href={n.href} target="_blank" rel="noreferrer noopener" className="text-amber-ink underline">{<Inline nodes={n.c} />}</a>;
  });
}

const HEADING = ["text-2xl", "text-xl", "text-lg", "text-base", "text-sm", "text-sm"];

export function Markdown({ source, empty = "Nothing to preview yet." }) {
  const blocks = parseMarkdown(source);
  if (!blocks.length) return <p className="text-sm text-dim">{empty}</p>;
  return (
    <div className="grid gap-3 text-sm leading-relaxed">
      {blocks.map((b, i) => {
        if (b.t === "heading") { const H = `h${Math.min(6, b.level + 1)}`; return <H key={i} className={`mt-2 font-semibold ${HEADING[b.level - 1]}`}><Inline nodes={b.c} /></H>; }
        if (b.t === "paragraph") return <p key={i}><Inline nodes={b.c} /></p>;
        if (b.t === "quote") return <blockquote key={i} className="border-l-2 border-amber pl-3 text-muted"><Inline nodes={b.c} /></blockquote>;
        if (b.t === "code") return <pre key={i} className="overflow-x-auto rounded-lg bg-surface-3 p-3 text-xs">{b.v}</pre>;
        if (b.t === "rule") return <hr key={i} className="border-line" />;
        const L = b.ordered ? "ol" : "ul";
        return <L key={i} className={`grid gap-1 pl-5 ${b.ordered ? "list-decimal" : "list-disc"}`}>{b.items.map((it, j) => <li key={j}><Inline nodes={it} /></li>)}</L>;
      })}
    </div>
  );
}
