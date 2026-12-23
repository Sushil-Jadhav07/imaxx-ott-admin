/**
 * A small Markdown reader for the page preview: headings, paragraphs, bullet and numbered lists, quotes, code, rules,
 * bold, italic, inline code and links. It returns a tree of plain objects (never HTML), so nothing typed in a page can run.
 */
const BLOCK_START = /^(#{1,6}\s|>|\s*[-*+]\s+|\s*\d+[.)]\s+|```|(-{3,}|\*{3,}|_{3,})\s*$)/;
const INLINE = /(`[^`]+`)|(\*\*[^*]+\*\*)|(__[^_]+__)|(\*[^*\s][^*]*\*)|(\b_[^_\s][^_]*_\b)|(\[[^\]]+\]\([^)\s]+\))/;

/** Only web and mail links are followed; anything else (javascript:, data:…) is shown as plain text. */
export const safeUrl = (u) => (/^(https?:\/\/|mailto:)/i.test(u.trim()) ? u.trim() : null);

export function parseInline(text) {
  // A fresh expression per call: the inner calls for bold / link text must not disturb this one's position.
  const re = new RegExp(INLINE.source, "g");
  const out = []; let last = 0;
  for (let m; (m = re.exec(text)); last = re.lastIndex) {
    if (m.index > last) out.push({ t: "text", v: text.slice(last, m.index) });
    const x = m[0];
    if (m[1]) out.push({ t: "code", v: x.slice(1, -1) });
    else if (m[2] || m[3]) out.push({ t: "strong", c: parseInline(x.slice(2, -2)) });
    else if (m[4] || m[5]) out.push({ t: "em", c: parseInline(x.slice(1, -1)) });
    else {
      const [, label, url] = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(x);
      const href = safeUrl(url);
      out.push(href ? { t: "link", href, c: parseInline(label) } : { t: "text", v: label });
    }
  }
  if (last < text.length) out.push({ t: "text", v: text.slice(last) });
  return out;
}

export function parseMarkdown(source) {
  const lines = String(source ?? "").replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^```/.test(line)) {
      const code = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      i++; blocks.push({ t: "code", v: code.join("\n") }); continue;
    }
    let m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (m) { blocks.push({ t: "heading", level: m[1].length, c: parseInline(m[2]) }); i++; continue; }
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { blocks.push({ t: "rule" }); i++; continue; }
    if (/^>/.test(line)) {
      const q = [];
      while (i < lines.length && /^>/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ""));
      blocks.push({ t: "quote", c: parseInline(q.join(" ").trim()) }); continue;
    }
    const list = (re, ordered) => {
      const items = [];
      while (i < lines.length && re.test(lines[i])) items.push(parseInline(lines[i++].replace(re, "").trim()));
      blocks.push({ t: "list", ordered, items });
    };
    if (/^\s*[-*+]\s+/.test(line)) { list(/^\s*[-*+]\s+/, false); continue; }
    if (/^\s*\d+[.)]\s+/.test(line)) { list(/^\s*\d+[.)]\s+/, true); continue; }
    const p = [];
    while (i < lines.length && lines[i].trim() && (!p.length || !BLOCK_START.test(lines[i]))) p.push(lines[i++].trim());
    blocks.push({ t: "paragraph", c: parseInline(p.join(" ")) });
  }
  return blocks;
}
