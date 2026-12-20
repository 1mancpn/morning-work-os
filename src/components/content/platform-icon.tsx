import type { ChannelPlatform } from "@prisma/client";
import { Globe } from "lucide-react";
import { cn } from "@/lib/utils";

// Brand-true social marks, no chip background — matches the content-tracking CI
// (Facebook, Instagram, TikTok, Lemon8, X). LINE is intentionally not a content
// channel here, so it falls through to the neutral globe glyph.
// SVG paths are from simple-icons (https://simpleicons.org), inlined to avoid a
// runtime fetch / extra dependency.

const FACEBOOK = "M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z";
const INSTAGRAM = "M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z";
const TIKTOK = "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z";
const YOUTUBE = "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z";
const X = "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z";
const LINE = "M24 10.304c0-5.369-5.383-9.738-12-9.738-6.616 0-12 4.369-12 9.738 0 4.814 4.269 8.846 10.036 9.608.391.084.922.258 1.057.592.121.303.079.778.039 1.085l-.171 1.027c-.053.303-.242 1.186 1.039.647 1.281-.54 6.911-4.069 9.428-6.967h-.001c1.739-1.907 2.574-3.842 2.574-5.991zm-18.988-2.595c.129 0 .234.105.234.234v4.153h2.287c.129 0 .233.104.233.233v.842c0 .129-.104.234-.233.234h-3.363c-.063 0-.119-.025-.161-.065l-.001-.001-.002-.002-.001-.001-.001-.002c-.04-.042-.065-.099-.065-.161v-5.229c0-.129.104-.234.233-.234h.841zm14.992 0c.129 0 .233.105.233.234v.842c0 .129-.104.234-.233.234h-2.287v.883h2.287c.129 0 .233.105.233.234v.842c0 .129-.104.233-.233.233h-2.287v.884h2.287c.129 0 .233.105.233.234v.842c0 .129-.104.234-.233.234h-3.363c-.063 0-.12-.025-.162-.065l-.001-.002-.002-.001v-.001l-.002-.002c-.04-.042-.064-.098-.064-.16v-5.229c0-.062.025-.119.065-.161l.002-.002.001-.001.002-.002c.042-.04.098-.064.161-.064h3.363zm-10.442 0c.129 0 .233.105.233.234v5.229c0 .129-.104.234-.233.234h-.842c-.129 0-.233-.105-.233-.234v-5.229c0-.129.104-.234.233-.234h.842zm2.127 0h.011l.011.001.018.001.012.002.011.002.011.003.011.003.01.004.011.004.01.005.01.005.01.006.009.006.009.007.008.007.009.008.007.009.001.001 2.394 3.233v-3.106c0-.129.104-.234.233-.234h.842c.129 0 .234.105.234.234v5.229c0 .129-.105.234-.234.234h-.841l-.022-.002h-.001l-.02-.003-.011-.002-.01-.003-.011-.003-.013-.005-.009-.004-.011-.006-.01-.005-.001-.001-.009-.006-.01-.008-.008-.006-.001-.002-.008-.008-2.394-3.233v3.107c0 .129-.104.234-.233.234h-.842c-.129 0-.233-.105-.233-.234v-5.229c0-.129.104-.234.233-.234h.83z";

function Glyph({ d, color, className }: { d: string; color: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill={color} className={cn("size-4", className)} aria-hidden>
      <path d={d} />
    </svg>
  );
}

export function PlatformIcon({ platform, className }: { platform: ChannelPlatform; className?: string }) {
  switch (platform) {
    case "FACEBOOK":
      return <Glyph d={FACEBOOK} color="#1877F2" className={className} />;
    case "YOUTUBE":
      return <Glyph d={YOUTUBE} color="#FF0000" className={className} />;
    case "X":
      return <Glyph d={X} color="#e7e9ea" className={className} />;
    case "LINE":
    case "LINE_OA":
      return <Glyph d={LINE} color="#06C755" className={className} />;
    case "TIKTOK":
      // CI = white note with cyan + magenta glitch offsets
      return (
        <span className={cn("relative inline-block size-4 shrink-0", className)}>
          <svg viewBox="0 0 24 24" className="absolute inset-0 size-full" style={{ fill: "#25F4EE", transform: "translate(-7%,7%)" }} aria-hidden><path d={TIKTOK} /></svg>
          <svg viewBox="0 0 24 24" className="absolute inset-0 size-full" style={{ fill: "#FE2C55", transform: "translate(7%,-7%)" }} aria-hidden><path d={TIKTOK} /></svg>
          <svg viewBox="0 0 24 24" className="relative size-full" style={{ fill: "#fff" }} aria-hidden><path d={TIKTOK} /></svg>
        </span>
      );
    case "INSTAGRAM":
      // brand gradient tile with white glyph (the gradient is the mark)
      return (
        <span
          className={cn("inline-flex size-4 shrink-0 items-center justify-center rounded-[5px] text-foreground", className)}
          style={{ background: "linear-gradient(45deg,#feda75 0%,#fa7e1e 25%,#d62976 50%,#962fbf 75%,#4f5bd5 100%)" }}
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="size-[68%]" aria-hidden><path d={INSTAGRAM} /></svg>
        </span>
      );
    case "LEMON8":
      // no glyph exists — use the real app icon
      // eslint-disable-next-line @next/next/no-img-element
      return <img src="/lemon8.png" alt="Lemon8" className={cn("size-4 shrink-0 rounded-[3px] object-contain", className)} />;
    default:
      // WEBSITE / OTHER → neutral globe
      return <Globe className={cn("size-4 shrink-0 text-muted-foreground", className)} />;
  }
}
