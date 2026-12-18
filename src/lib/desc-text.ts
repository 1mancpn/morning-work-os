// Task descriptions can be Tiptap **HTML** or legacy **markdown**. These helpers
// turn either into readable plain text (for list/card previews) and count any
// embedded checklist so cards never show raw `<p>`/`- [ ]` noise.

export function descToText(raw: string | null | undefined): string {
  if (!raw) return "";
  let s = raw;
  if (/<\/?[a-z][\s\S]*>/i.test(s)) {
    // HTML (Tiptap)
    s = s
      .replace(/<li[^>]*data-checked="true"[^>]*>/gi, "\n☑ ")   // ☑
      .replace(/<li[^>]*data-checked="false"[^>]*>/gi, "\n☐ ")  // ☐
      .replace(/<li[^>]*>/gi, "\n• ")                           // •
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|h[1-6]|li|ul|ol|blockquote)>/gi, "\n")
      .replace(/<input[^>]*>/gi, "")
      .replace(/<[^>]+>/g, "");
  } else {
    // markdown
    s = s
      .replace(/^\s*[-*]\s*\[[xX]\]\s*/gm, "☑ ")
      .replace(/^\s*[-*]\s*\[ \]\s*/gm, "☐ ")
      .replace(/[#*`>_~]/g, "");
  }
  s = s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/gi, "'");
  return s.replace(/\n{2,}/g, "\n").replace(/[ \t]{2,}/g, " ").trim();
}

// Make bare URLs in an HTML string clickable (text nodes only, skips existing
// links/attributes). Browser-only; returns the input unchanged during SSR.
export function linkifyHtml(html: string | null | undefined): string {
  if (!html) return "";
  if (typeof window === "undefined" || typeof DOMParser === "undefined") return html;
  try {
    const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    const urlRe = /(https?:\/\/[^\s<]+)/g;
    const nodes: Text[] = [];
    let cur: Node | null;
    while ((cur = walker.nextNode())) nodes.push(cur as Text);
    for (const tn of nodes) {
      const text = tn.nodeValue ?? "";
      if (!/https?:\/\//.test(text) || tn.parentElement?.closest("a")) continue;
      const frag = doc.createDocumentFragment();
      let last = 0; let m: RegExpExecArray | null; urlRe.lastIndex = 0;
      while ((m = urlRe.exec(text))) {
        if (m.index > last) {
          const before = text.slice(last, m.index);
          // add a space when a URL is glued to the preceding word
          frag.appendChild(doc.createTextNode(before && !/\s$/.test(before) ? before + " " : before));
        }
        const a = doc.createElement("a");
        a.setAttribute("href", m[1]); a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener noreferrer");
        a.textContent = m[1];
        frag.appendChild(a);
        last = m.index + m[1].length;
      }
      if (last < text.length) frag.appendChild(doc.createTextNode(text.slice(last)));
      tn.replaceWith(frag);
    }
    return doc.body.innerHTML;
  } catch { return html; }
}

export function checklistStats(raw: string | null | undefined): { done: number; total: number } {
  if (!raw) return { done: 0, total: 0 };
  if (/data-type="taskItem"/i.test(raw)) {
    const total = (raw.match(/data-type="taskItem"/gi) ?? []).length;
    const done = (raw.match(/data-checked="true"/gi) ?? []).length;
    return { done, total };
  }
  const total = (raw.match(/^\s*[-*]\s*\[[ xX]\]/gm) ?? []).length;
  const done = (raw.match(/^\s*[-*]\s*\[[xX]\]/gm) ?? []).length;
  return { done, total };
}
