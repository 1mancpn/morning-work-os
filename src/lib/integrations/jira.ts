/**
 * Shared Jira helpers. Actual per-user sync logic lives in `./jira-personal.ts`.
 */

/**
 * Atlassian Document Format (ADF) node. Recursively walks content and extracts text.
 * https://developer.atlassian.com/cloud/jira/platform/apis/document/structure/
 */
export type AdfNode = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  content?: AdfNode[];
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
};

export function adfToPlainText(node: AdfNode | null | undefined): string {
  if (!node) return "";
  if (typeof node.text === "string") return node.text;

  if (node.type === "mention") {
    const attrs = node.attrs as { text?: string; displayName?: string } | undefined;
    return attrs?.text ?? attrs?.displayName ?? "";
  }
  if (node.type === "emoji") {
    const attrs = node.attrs as { shortName?: string; text?: string } | undefined;
    return attrs?.text ?? attrs?.shortName ?? "";
  }
  if (node.type === "hardBreak") return "\n";

  // Inline media nodes — emit a marker since the real file shows in the
  // attachments gallery. Keep context of filename/alt if Jira provides it.
  if (node.type === "media") {
    const attrs = node.attrs as
      | { alt?: string; type?: string; collection?: string }
      | undefined;
    const label = attrs?.alt || (attrs?.type === "link" ? "ลิงก์" : "รูปภาพ");
    return `[${label}]`;
  }
  if (node.type === "mediaSingle" || node.type === "mediaGroup" || node.type === "mediaInline") {
    const inner = (node.content ?? []).map(adfToPlainText).join("");
    return (inner || "[รูปภาพ]") + "\n";
  }

  const inner = (node.content ?? []).map(adfToPlainText).join("");

  const blockTypes = new Set([
    "paragraph",
    "heading",
    "bulletList",
    "orderedList",
    "listItem",
    "blockquote",
    "codeBlock",
    "rule",
  ]);
  if (blockTypes.has(node.type ?? "")) {
    const bullet = node.type === "listItem" ? "• " : "";
    return `${bullet}${inner}\n`;
  }
  return inner;
}
