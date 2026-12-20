"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { safeRehypePlugins } from "@/lib/safe-markdown";
import type { Components } from "react-markdown";
import { Sparkles, AlertTriangle, Info, CheckCircle2, Pin } from "lucide-react";
import { cn } from "@/lib/utils";
import { ZoomableImage } from "@/components/common/zoomable-image";

const CALLOUT_MAP: Record<string, { icon: React.ElementType; color: string }> = {
  "💡": { icon: Sparkles, color: "border-amber-500/30 bg-amber-500/[0.05] text-amber-700 dark:text-amber-100" },
  "⚠️": { icon: AlertTriangle, color: "border-red-500/30 bg-red-500/[0.05] text-red-700 dark:text-red-100" },
  "📌": { icon: Pin, color: "border-sky-500/30 bg-sky-500/[0.05] text-sky-700 dark:text-sky-100" },
  "ℹ️": { icon: Info, color: "border-sky-500/30 bg-sky-500/[0.05] text-sky-700 dark:text-sky-100" },
  "✅": { icon: CheckCircle2, color: "border-emerald-500/30 bg-emerald-500/[0.05] text-emerald-700 dark:text-emerald-100" },
};

function cleanContent(md: string): string {
  return md
    .replace(/‣/g, "") // empty mention markers
    .replace(/^\s*\n/gm, "\n") // collapse whitespace-only lines
    .replace(/\n{3,}/g, "\n\n");
}

export function HandbookContent({ content }: { content: string }) {
  const cleaned = cleanContent(content);

  const components: Components = {
    blockquote({ children, ...props }) {
      // Detect emoji-prefixed callouts
      const childArr = Array.isArray(children) ? children : [children];
      // Extract first meaningful text to find emoji
      let firstText = "";
      const walk = (node: React.ReactNode): void => {
        if (typeof node === "string") firstText += node;
        else if (Array.isArray(node)) node.forEach(walk);
        else if (
          node &&
          typeof node === "object" &&
          "props" in node &&
          (node as { props?: { children?: React.ReactNode } }).props?.children
        ) {
          walk((node as { props: { children: React.ReactNode } }).props.children);
        }
      };
      walk(childArr);
      const trimmed = firstText.trim();
      const emoji = Object.keys(CALLOUT_MAP).find((e) => trimmed.startsWith(e));

      if (emoji) {
        const meta = CALLOUT_MAP[emoji];
        const Icon = meta.icon;
        return (
          <div className={cn("my-4 flex gap-3 rounded-xl border p-4", meta.color)} {...(props as Record<string, unknown>)}>
            <Icon className="mt-0.5 size-5 shrink-0" />
            <div className="min-w-0 flex-1 [&>:first-child]:mt-0 [&>:last-child]:mb-0">{children}</div>
          </div>
        );
      }

      return (
        <blockquote
          className="my-4 border-l-4 border-sky-500/40 bg-sky-500/[0.03] py-1 pl-4 italic text-muted-foreground"
          {...(props as Record<string, unknown>)}
        >
          {children}
        </blockquote>
      );
    },

    h1({ children, ...props }) {
      return (
        <h1 className="mt-12 mb-4 text-3xl font-bold tracking-tight text-foreground" {...(props as Record<string, unknown>)}>
          {children}
        </h1>
      );
    },
    h2({ children, ...props }) {
      return (
        <h2 className="group mt-10 mb-3 flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground" {...(props as Record<string, unknown>)}>
          <span className="h-6 w-1 rounded-full bg-gradient-to-b from-amber-400 to-amber-600" />
          {children}
        </h2>
      );
    },
    h3({ children, ...props }) {
      return (
        <h3 className="mt-8 mb-2 text-xl font-semibold tracking-tight text-foreground" {...(props as Record<string, unknown>)}>
          {children}
        </h3>
      );
    },
    h4({ children, ...props }) {
      return (
        <h4 className="mt-6 mb-2 text-base font-semibold text-foreground" {...(props as Record<string, unknown>)}>
          {children}
        </h4>
      );
    },

    a({ children, href, ...props }) {
      const external = href?.startsWith("http");
      return (
        <a
          href={href}
          target={external ? "_blank" : undefined}
          rel={external ? "noopener noreferrer" : undefined}
          className="text-sky-600 dark:text-sky-400 underline-offset-4 transition hover:text-sky-600 dark:text-sky-300 hover:underline"
          {...(props as Record<string, unknown>)}
        >
          {children}
        </a>
      );
    },

    hr() {
      return (
        <div className="my-10 flex items-center justify-center">
          <div className="h-px w-full bg-gradient-to-r from-transparent via-tint/15 to-transparent" />
        </div>
      );
    },

    ul({ children, ...props }) {
      return <ul className="my-4 space-y-1.5 pl-1 list-none" {...(props as Record<string, unknown>)}>{children}</ul>;
    },
    ol({ children, ...props }) {
      return <ol className="my-4 space-y-1.5 list-decimal pl-6 marker:text-muted-foreground" {...(props as Record<string, unknown>)}>{children}</ol>;
    },
    li({ children, ...props }) {
      const childArr = Array.isArray(children) ? children : [children];
      // Detect if direct parent uses list-decimal (via ol) vs ul — but simpler: render both
      return (
        <li className="flex gap-2 text-foreground [&_ul]:mt-1.5 [&_ol]:mt-1.5" {...(props as Record<string, unknown>)}>
          <span className="mt-[0.7rem] inline-block size-1 shrink-0 rounded-full bg-zinc-500" />
          <span className="min-w-0 flex-1">{childArr}</span>
        </li>
      );
    },

    p({ children, ...props }) {
      return <p className="my-3 leading-relaxed text-foreground" {...(props as Record<string, unknown>)}>{children}</p>;
    },

    strong({ children, ...props }) {
      return <strong className="font-semibold text-foreground" {...(props as Record<string, unknown>)}>{children}</strong>;
    },

    code({ children, ...props }) {
      return (
        <code className="rounded bg-tint/10 px-1.5 py-0.5 font-mono text-[13px] text-amber-700 dark:text-amber-200" {...(props as Record<string, unknown>)}>
          {children}
        </code>
      );
    },

    img({ src, alt }) {
      if (typeof src !== "string" || !src) return null;
      return <ZoomableImage src={src} alt={alt ?? ""} className="my-6 rounded-xl border border-tint/10" />;
    },

    table({ children, ...props }) {
      return (
        <div className="my-6 overflow-x-auto rounded-xl border border-tint/10">
          <table className="w-full text-sm" {...(props as Record<string, unknown>)}>
            {children}
          </table>
        </div>
      );
    },
    thead({ children, ...props }) {
      return (
        <thead className="border-b border-tint/10 bg-tint/[0.02] text-xs uppercase tracking-wider text-muted-foreground" {...(props as Record<string, unknown>)}>
          {children}
        </thead>
      );
    },
    td({ children, ...props }) {
      return <td className="border-t border-tint/5 px-4 py-2.5 text-foreground" {...(props as Record<string, unknown>)}>{children}</td>;
    },
    th({ children, ...props }) {
      return <th className="px-4 py-2.5 text-left font-semibold" {...(props as Record<string, unknown>)}>{children}</th>;
    },
  };

  return (
    <div className="text-[15px]">
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={safeRehypePlugins} components={components}>
        {cleaned}
      </ReactMarkdown>
    </div>
  );
}
