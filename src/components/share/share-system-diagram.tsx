"use client";

import type { ReactNode } from "react";
import { Users, Globe, MonitorSmartphone, Server, Database, Boxes, CreditCard, Sparkles, LayoutTemplate, Workflow } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ShareSysInfoPublic } from "@/lib/projects/share-system-info";
import { TechChip, type AnyIcon } from "@/components/share/tech-icons";
import { DiagramNode, DiagramConn } from "@/components/share/share-diagram-parts";

// "โครงสร้างระบบ" view — a real architecture diagram built from the project's ACTUAL
// stack (each item bucketed into a tier by keyword). Client → Edge → an Infrastructure
// boundary wrapping the app tier (Frontend | Backend | Admin/CMS) and the data/service
// tier (Database | Cache | Search&AI | Payment). Connectors are bidirectional (request
// ⇄ response, incl. payment webhooks).

type Tier = { key: string; label: string; sub: string; icon: AnyIcon; accent: string; ring: string; match: RegExp[] };

const TIERS: Tier[] = [
  { key: "edge", label: "Edge & เครือข่าย", sub: "CDN · WAF · DDoS · Rate Limiting / กันบอท", icon: Globe, accent: "text-orange-600 dark:text-orange-300", ring: "border-orange-500/30",
    match: [/cloudflare/i, /nginx/i, /\bcdn\b/i, /\bwaf\b/i, /load\s?balanc/i, /gateway/i] },
  { key: "frontend", label: "Frontend — หน้าบ้าน", sub: "เว็บไซต์ / แอปพลิเคชัน", icon: MonitorSmartphone, accent: "text-sky-600 dark:text-sky-300", ring: "border-sky-500/30",
    match: [/react/i, /next/i, /vue/i, /angular/i, /svelte/i, /tailwind/i, /flutter/i, /\bmobile\b/i, /typescript/i] },
  { key: "search", label: "ค้นหา & AI แนะนำสินค้า", sub: "Search Engine · AI Recommendation", icon: Sparkles, accent: "text-fuchsia-600 dark:text-fuchsia-300", ring: "border-fuchsia-500/30",
    match: [/elastic(search)?|opensearch|meilisearch|typesense|algolia|\bsolr\b/i, /vector|pgvector|pinecone|qdrant|weaviate|embedding/i, /recommend|แนะนำ|personaliz/i, /\bai\b|\bml\b|\bllm\b|openai|anthropic|claude/i, /\bsearch\b|ค้นหา/i] },
  { key: "cache", label: "แคช / คิว", sub: "In-memory · Session · Queue", icon: Boxes, accent: "text-rose-600 dark:text-rose-300", ring: "border-rose-500/30",
    match: [/redis/i, /memcached/i, /rabbitmq/i, /kafka/i, /\bqueue\b/i, /bullmq/i] },
  { key: "integration", label: "บริการเชื่อมต่อ / ชำระเงิน", sub: "ชำระผ่าน Omise (PCI-DSS) · บัตร/PromptPay/โอน/e-wallet · ไม่เก็บเลขบัตร (Tokenized)", icon: CreditCard, accent: "text-indigo-600 dark:text-indigo-300", ring: "border-indigo-500/30",
    match: [/omise|opn/i, /stripe/i, /promptpay/i, /2c2p|gbprimepay|paypal/i, /line\s?pay/i, /payment|ชำระเงิน/i] },
  { key: "backend", label: "Backend / API", sub: "ตรรกะธุรกิจ · ยืนยันตัวตน (JWT/OTP) · สิทธิ์ตามบทบาท (RBAC) · คีย์ลับแยกเก็บ", icon: Server, accent: "text-violet-600 dark:text-violet-300", ring: "border-violet-500/30",
    match: [/node/i, /nest/i, /express/i, /golang/i, /\bgo\b/i, /python/i, /django/i, /fastapi/i, /spring/i, /laravel/i, /\bphp\b/i, /micro\s?service/i, /\bapi\b/i, /graphql/i, /grpc/i, /\botp\b/i, /\bauth\b/i] },
  { key: "database", label: "ฐานข้อมูล", sub: "จัดเก็บข้อมูลหลัก · Private Subnet · เข้ารหัส (at-rest / สำรองข้อมูล)", icon: Database, accent: "text-emerald-600 dark:text-emerald-300", ring: "border-emerald-500/30",
    match: [/postgres/i, /mysql/i, /mariadb/i, /mongo/i, /sqlite/i, /\bdb\b/i] },
];
const tier = (k: string) => TIERS.find((t) => t.key === k)!;

const INFRA: RegExp[] = [/docker/i, /ubuntu/i, /linux/i, /kubernetes/i, /\bk8s\b/i, /\baws\b/i, /amazon/i, /\bgcp\b/i, /google\s?cloud/i, /azure/i, /digitalocean/i, /terraform/i, /\bvps\b/i];
const META = /^micro\s?service\s*\/?\s*api$/i; // pattern label, not a real component — drop from chips

function classify(stack: string[]) {
  const buckets = new Map<string, string[]>();
  const infra: string[] = [];
  const other: string[] = [];
  for (const raw of stack) {
    const item = raw.trim();
    if (!item) continue;
    const t = TIERS.find((tr) => tr.match.some((re) => re.test(item)));
    if (t) {
      const arr = buckets.get(t.key) ?? [];
      arr.push(item);
      buckets.set(t.key, arr);
      continue;
    }
    if (INFRA.some((re) => re.test(item))) { infra.push(item); continue; }
    other.push(item);
  }
  return { buckets, infra, other };
}

const gridCls = (n: number) => (n >= 3 ? "sm:grid-cols-2 lg:grid-cols-3" : n === 2 ? "sm:grid-cols-2" : "");

// Runtime groups — split the backend into separate service nodes so a multi-language
// backend reads as microservices, not one monolith box. Only splits when ≥2 groups exist.
const RUNTIMES = [
  { key: "api", re: /node|nest|express/i, label: "Backend API", sub: "API หลัก · คำสั่งซื้อ / สินค้า / สมาชิก · Auth (JWT/OTP · RBAC)" },
  { key: "go", re: /golang|\bgo\b/i, label: "Go Microservice", sub: "บริการประสิทธิภาพสูง (ค้นหา / สต็อก)" },
  { key: "py", re: /python|django|fastapi/i, label: "Python Service", sub: "บริการเสริม" },
  { key: "php", re: /php|laravel/i, label: "PHP Service", sub: "บริการเว็บ" },
];
function backendGroups(be: string[]) {
  const groups = RUNTIMES.map((r) => ({ ...r, chips: be.filter((c) => r.re.test(c)) })).filter((g) => g.chips.length);
  const claimed = new Set(groups.flatMap((g) => g.chips));
  const leftover = be.filter((c) => !claimed.has(c)); // OTP, graphql, etc → attach to the main API group
  if (groups.length && leftover.length) groups[0].chips.push(...leftover);
  return groups;
}

export function ShareSystemDiagram({ info }: { info: ShareSysInfoPublic }) {
  const { buckets, infra, other } = classify(info.stack);

  const edge = buckets.get("edge") ?? [];
  const fe = buckets.get("frontend") ?? [];
  const be = (buckets.get("backend") ?? []).filter((c) => !META.test(c));
  const db = buckets.get("database") ?? [];
  const cache = buckets.get("cache") ?? [];
  const search = buckets.get("search") ?? [];
  const ext = buckets.get("integration") ?? [];
  const baseChips = [...infra, ...other];

  const hasFe = fe.length > 0 || !!info.feUrl;
  const hasBe = be.length > 0;
  const hasAdmin = !!info.beUrl;
  const hasApp = hasFe || hasBe || hasAdmin || db.length > 0 || cache.length > 0 || search.length > 0 || ext.length > 0;

  if (edge.length === 0 && !hasApp && baseChips.length === 0) {
    return <p className="rounded-xl border border-dashed border-tint/10 py-12 text-center text-sm text-muted-foreground">ยังไม่มีข้อมูลสถาปัตยกรรมระบบ</p>;
  }

  // app tier (Frontend | Backend | Admin/CMS)
  const appNodes: ReactNode[] = [];
  if (hasFe) appNodes.push(<DiagramNode key="fe" icon={tier("frontend").icon} label={tier("frontend").label} sub={tier("frontend").sub} accent={tier("frontend").accent} ring={tier("frontend").ring} chips={fe} url={info.feUrl} />);
  if (hasBe) {
    const bt = tier("backend");
    const groups = backendGroups(be);
    if (groups.length >= 2) {
      // ≥2 runtimes → one node per service (microservices)
      for (const g of groups) appNodes.push(<DiagramNode key={`be-${g.key}`} icon={Server} label={g.label} sub={g.sub} accent={bt.accent} ring={bt.ring} chips={g.chips} />);
    } else {
      appNodes.push(<DiagramNode key="be" icon={bt.icon} label={bt.label} sub={bt.sub} accent={bt.accent} ring={bt.ring} chips={be} />);
    }
  }
  if (hasAdmin) appNodes.push(<DiagramNode key="admin" icon={LayoutTemplate} label="หลังบ้าน (Admin / CMS)" sub="จัดการเนื้อหา/คำสั่งซื้อ · เข้าถึงแบบจำกัดสิทธิ์" accent="text-teal-600 dark:text-teal-300" ring="border-teal-500/30" url={info.beUrl} />);

  // data & service tier (Database | Cache | Search&AI | Payment)
  const dataNodes: ReactNode[] = [];
  if (db.length) dataNodes.push(<DiagramNode key="db" icon={tier("database").icon} label={tier("database").label} sub={tier("database").sub} accent={tier("database").accent} ring={tier("database").ring} chips={db} />);
  if (cache.length) dataNodes.push(<DiagramNode key="cache" icon={tier("cache").icon} label={tier("cache").label} sub={tier("cache").sub} accent={tier("cache").accent} ring={tier("cache").ring} chips={cache} />);
  if (search.length) dataNodes.push(<DiagramNode key="search" icon={tier("search").icon} label={tier("search").label} sub={tier("search").sub} accent={tier("search").accent} ring={tier("search").ring} chips={search} />);
  if (ext.length) dataNodes.push(<DiagramNode key="ext" icon={tier("integration").icon} label={tier("integration").label} sub={tier("integration").sub} accent={tier("integration").accent} ring={tier("integration").ring} chips={ext} />);

  return (
    <div className="w-full space-y-4">
      <p className="text-xs leading-relaxed text-muted-foreground">
        ภาพรวมสถาปัตยกรรมระบบ · จัดกลุ่มตามเทคโนโลยีจริงที่โปรเจกต์นี้ใช้งาน (อัปเดตอัตโนมัติจากข้อมูลระบบ)
      </p>
      <div className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
        <Workflow className="size-4 text-muted-foreground" /> แผนผังการทำงานของระบบ (System Architecture)
      </div>

      {/* client entry */}
      <div className="mx-auto max-w-xl">
        <DiagramNode icon={Users} label="ผู้ใช้งาน" sub="เบราว์เซอร์ / มือถือ" accent="text-foreground" ring="border-tint/20" />
      </div>

      {edge.length > 0 && (
        <>
          <DiagramConn label="HTTPS" />
          <div className="mx-auto max-w-xl">
            <DiagramNode icon={tier("edge").icon} label={tier("edge").label} sub={tier("edge").sub} accent={tier("edge").accent} ring={tier("edge").ring} chips={edge} />
          </div>
        </>
      )}

      {hasApp && (
        <>
          <DiagramConn label="รับคำขอเข้าระบบ (TLS)" />
          {/* Infrastructure boundary — everything below runs inside it (containers / OS / cloud) */}
          <div className="rounded-2xl border border-dashed border-tint/30 bg-gradient-to-b from-tint/[0.05] to-transparent p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-b border-dashed border-tint/15 pb-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground"><Boxes className="size-4" /> โครงสร้างพื้นฐาน (Infrastructure) · แบ่งโซน Public / Private</span>
              {baseChips.length > 0 && <div className="flex flex-wrap gap-1.5">{baseChips.map((c) => <TechChip key={c} label={c} />)}</div>}
            </div>

            {/* app tier */}
            {appNodes.length > 0 && <div className={cn("grid items-stretch gap-4", gridCls(appNodes.length))}>{appNodes}</div>}

            {/* data & service tier */}
            {dataNodes.length > 0 && (
              <>
                <DiagramConn label="เรียกใช้ข้อมูล & บริการ (เข้ารหัส TLS)" />
                <div className={cn("grid items-stretch gap-4", gridCls(dataNodes.length))}>{dataNodes}</div>
              </>
            )}
          </div>
        </>
      )}

      {/* infra chips when there is no app tier to wrap them in */}
      {!hasApp && baseChips.length > 0 && (
        <>
          <DiagramConn />
          <div className="mx-auto max-w-md rounded-2xl border border-dashed border-tint/25 bg-tint/[0.02] p-4">
            <div className="flex items-center gap-2"><span className="grid size-8 place-items-center rounded-lg border border-tint/10 bg-tint/[0.05] text-muted-foreground"><Boxes className="size-4" /></span><span className="text-sm font-bold text-foreground">โครงสร้างพื้นฐาน</span></div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">{baseChips.map((c) => <TechChip key={c} label={c} />)}</div>
          </div>
        </>
      )}
    </div>
  );
}
