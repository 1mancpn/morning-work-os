import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema, type Options as SanitizeSchema } from "rehype-sanitize";
import type { Options as MarkdownOptions } from "react-markdown";

type PluggableList = NonNullable<MarkdownOptions["rehypePlugins"]>;

// User content (task descriptions, notes, handbook, comments, share pages) is
// Markdown that may contain raw HTML from the RichEditor (tiptap). rehype-raw
// alone turns any <script>, onerror=, javascript: URL or <iframe> into live
// DOM, so everything raw goes through rehype-sanitize (GitHub-style allowlist)
// right after it. The schema adds only what tiptap emits: highlight <mark>,
// underline, task lists (data-* + label/checkbox) and image sizes.
const schema: SanitizeSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), "mark", "u", "label", "figure", "figcaption"],
  attributes: {
    ...defaultSchema.attributes,
    "*": [...(defaultSchema.attributes?.["*"] ?? []), "className", "data*"],
    img: [...(defaultSchema.attributes?.img ?? []), "alt", "title", "width", "height"],
    input: [...(defaultSchema.attributes?.input ?? []), "checked"],
    a: [...(defaultSchema.attributes?.a ?? []), "target", "rel"],
  },
};

export const safeRehypePlugins: PluggableList = [rehypeRaw, [rehypeSanitize, schema]];
