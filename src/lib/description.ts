/** A run of text inside a block; `bold` comes from <strong>/<b>. */
export type Span = { text: string; bold: boolean };

export type DescriptionBlock =
  | { kind: "heading"; spans: Span[] }
  | { kind: "paragraph"; spans: Span[] }
  | { kind: "list"; items: Span[][] };

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
};

const decode = (text: string) =>
  text.replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39);/g, (entity) => ENTITIES[entity] ?? entity);

/** Splits inline HTML into plain-text spans, keeping only bold. Every other tag is dropped and its text kept. */
function spansOf(html: string): Span[] {
  const spans: Span[] = [];
  let bold = 0;
  for (const part of html.split(/(<\/?[a-zA-Z][^>]*>)/)) {
    const tag = /^<(\/?)([a-zA-Z0-9]+)/.exec(part);
    if (tag) {
      if (tag[2] === "strong" || tag[2] === "b") bold = Math.max(0, bold + (tag[1] ? -1 : 1));
      continue;
    }
    const text = decode(part).replace(/\s+/g, " ");
    if (text.trim()) spans.push({ text, bold: bold > 0 });
  }
  return spans;
}

/**
 * Reads the simple HTML a Shopify description is made of (headings, paragraphs, lists) into blocks the app can
 * draw natively. It never executes or renders HTML: unknown tags are dropped and only their text survives.
 */
export function parseDescription(html: string): DescriptionBlock[] {
  const blocks: DescriptionBlock[] = [];
  const pattern = /<(h[1-6]|p|ul|ol)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  for (const match of html.matchAll(pattern)) {
    const tag = (match[1] ?? "").toLowerCase();
    const inner = match[2] ?? "";
    if (tag.startsWith("h")) {
      const spans = spansOf(inner);
      if (spans.length) blocks.push({ kind: "heading", spans });
    } else if (tag === "p") {
      const spans = spansOf(inner);
      if (spans.length) blocks.push({ kind: "paragraph", spans });
    } else {
      const items = [...inner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)]
        .map((item) => spansOf(item[1] ?? ""))
        .filter((spans) => spans.length > 0);
      if (items.length) blocks.push({ kind: "list", items });
    }
  }
  return blocks;
}
