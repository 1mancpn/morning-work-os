"use client";

import {
  SiReact, SiNextdotjs, SiNodedotjs, SiNestjs, SiGo, SiPostgresql, SiDocker, SiNginx, SiUbuntu,
  SiCloudflare, SiTypescript, SiTailwindcss, SiRedis, SiMongodb, SiMysql, SiMariadb, SiKubernetes,
  SiVercel, SiGooglecloud, SiDigitalocean, SiLine, SiFlutter, SiVuedotjs, SiPrisma, SiExpress,
  SiStripe, SiSqlite, SiElasticsearch, SiPython, SiPhp, SiLaravel, SiGraphql, SiFirebase,
  SiGithub, SiGithubactions, SiGitlab, SiJenkins,
} from "react-icons/si";
import { FaAws } from "react-icons/fa6";
import { Boxes, ShieldCheck, CreditCard, Cpu, KeyRound, Cloud, Search, Sparkles, LayoutTemplate, BarChart3, Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AWS_ICON } from "@/components/share/aws-service-icons";

// Shared brand-logo resolver for the customer share page — used by the system-info
// panel and the architecture diagram so tech chips render real brand marks + colors.
// react-icons/si = Simple Icons (dropped Amazon/AWS + Omise over trademark policy),
// so AWS falls back to Font Awesome's FaAws and Omise to a generic payment icon.

export type AnyIcon = React.ComponentType<{ className?: string; style?: React.CSSProperties }>;

// Omise's brand mark (the ring "O") — Simple Icons dropped it, so we inline the
// official path from omise.co's logo. fill=currentColor so it tints via `style.color`.
function OmiseLogo({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 273 273" className={className} style={style} fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M136.538 0.0234C61.144 0.0234 0 61.140 0 136.523C0 211.906 61.144 273 136.538 273C211.932 273 273.076 211.883 273.076 136.523C273.076 61.163 211.954 0.0234 136.538 0.0234ZM136.538 233.965C82.698 233.965 39.03 190.339 39.03 136.501C39.03 82.662 82.698 39.058 136.538 39.058C190.378 39.058 234.046 82.685 234.046 136.523C234.046 190.361 190.4 233.988 136.538 233.988V233.965Z" />
    </svg>
  );
}

// Exact-brand lookup (key = lowercased stack label). `color` omitted → inherits text
// color (used for marks whose brand black/near-black is invisible on a dark board).
const STACK_ICON: Record<string, { Icon: AnyIcon; color?: string }> = {
  "react": { Icon: SiReact, color: "#61DAFB" },
  "react native": { Icon: SiReact, color: "#61DAFB" },
  "next.js": { Icon: SiNextdotjs },
  "nextjs": { Icon: SiNextdotjs },
  "node.js": { Icon: SiNodedotjs, color: "#5FA04E" },
  "nodejs": { Icon: SiNodedotjs, color: "#5FA04E" },
  "nestjs": { Icon: SiNestjs, color: "#E0234E" },
  "nest.js": { Icon: SiNestjs, color: "#E0234E" },
  "express": { Icon: SiExpress },
  "golang": { Icon: SiGo, color: "#00ADD8" },
  "go": { Icon: SiGo, color: "#00ADD8" },
  "python": { Icon: SiPython, color: "#3776AB" },
  "php": { Icon: SiPhp, color: "#777BB4" },
  "laravel": { Icon: SiLaravel, color: "#FF2D20" },
  "graphql": { Icon: SiGraphql, color: "#E10098" },
  "postgresql": { Icon: SiPostgresql, color: "#4169E1" },
  "postgres": { Icon: SiPostgresql, color: "#4169E1" },
  "mysql": { Icon: SiMysql, color: "#4479A1" },
  "mariadb": { Icon: SiMariadb, color: "#003545" },
  "mongodb": { Icon: SiMongodb, color: "#47A248" },
  "sqlite": { Icon: SiSqlite, color: "#003B57" },
  "redis": { Icon: SiRedis, color: "#FF4438" },
  "elasticsearch": { Icon: SiElasticsearch, color: "#005571" },
  "firebase": { Icon: SiFirebase, color: "#DD2C00" },
  "prisma": { Icon: SiPrisma },
  "docker": { Icon: SiDocker, color: "#2496ED" },
  "kubernetes": { Icon: SiKubernetes, color: "#326CE5" },
  "k8s": { Icon: SiKubernetes, color: "#326CE5" },
  "nginx": { Icon: SiNginx, color: "#009639" },
  "ubuntu": { Icon: SiUbuntu, color: "#E95420" },
  "cloudflare": { Icon: SiCloudflare, color: "#F38020" },
  "aws": { Icon: FaAws, color: "#FF9900" },
  "amazon web services": { Icon: FaAws, color: "#FF9900" },
  "gcp": { Icon: SiGooglecloud, color: "#4285F4" },
  "google cloud": { Icon: SiGooglecloud, color: "#4285F4" },
  "digitalocean": { Icon: SiDigitalocean, color: "#0080FF" },
  "vercel": { Icon: SiVercel },
  "typescript": { Icon: SiTypescript, color: "#3178C6" },
  "tailwind": { Icon: SiTailwindcss, color: "#06B6D4" },
  "tailwindcss": { Icon: SiTailwindcss, color: "#06B6D4" },
  "vue": { Icon: SiVuedotjs, color: "#4FC08D" },
  "vue.js": { Icon: SiVuedotjs, color: "#4FC08D" },
  "flutter": { Icon: SiFlutter, color: "#02569B" },
  "line": { Icon: SiLine, color: "#00C300" },
  "stripe": { Icon: SiStripe, color: "#635BFF" },
  "omise": { Icon: OmiseLogo, color: "#1957DB" },
  "github": { Icon: SiGithub },
  "github actions": { Icon: SiGithubactions, color: "#2088FF" },
  "githubactions": { Icon: SiGithubactions, color: "#2088FF" },
  "gitlab": { Icon: SiGitlab, color: "#FC6D26" },
  "jenkins": { Icon: SiJenkins, color: "#D24939" },
  // AWS services — official multi-color architecture icons (ignore color tinting).
  "ec2": { Icon: AWS_ICON.ec2 },
  "ecs": { Icon: AWS_ICON.ecs },
  "fargate": { Icon: AWS_ICON.fargate },
  "ecr": { Icon: AWS_ICON.ecr },
  "rds": { Icon: AWS_ICON.rds },
  "documentdb": { Icon: AWS_ICON.documentdb },
  "elasticache": { Icon: AWS_ICON.elasticache },
  "s3": { Icon: AWS_ICON.s3 },
  "cloudfront": { Icon: AWS_ICON.cloudfront },
  "route 53": { Icon: AWS_ICON.route53 },
  "route53": { Icon: AWS_ICON.route53 },
  "vpc": { Icon: AWS_ICON.vpc },
  "alb": { Icon: AWS_ICON.elb },
  "elb": { Icon: AWS_ICON.elb },
  "cloudwatch": { Icon: AWS_ICON.cloudwatch },
  "ses": { Icon: AWS_ICON.ses },
  "sqs": { Icon: AWS_ICON.sqs },
  "secrets manager": { Icon: AWS_ICON["secrets manager"] },
  "lambda": { Icon: AWS_ICON.lambda },
};

// Concept fallbacks (no single brand) — matched by keyword when no exact brand hit.
const CONCEPT_ICON: { match: RegExp; Icon: AnyIcon; color?: string }[] = [
  { match: /omise|opn|promptpay|2c2p|gbprimepay|paypal|payment|line\s?pay|\bpay\b|ชำระเงิน/i, Icon: CreditCard, color: "#4F46E5" },
  { match: /\bai\b|\bml\b|\bllm\b|openai|anthropic|claude|recommend|แนะนำ|personaliz|embedding|vector/i, Icon: Sparkles, color: "#C026D3" },
  { match: /search|opensearch|meilisearch|typesense|algolia|\bsolr\b|ค้นหา/i, Icon: Search, color: "#0EA5E9" },
  { match: /\bcms\b|strapi|sanity|payload|contentful|wordpress|directus|จัดการเนื้อหา/i, Icon: LayoutTemplate, color: "#0D9488" },
  { match: /analytic|metabase|grafana|bigquery|report|dashboard|วิเคราะห์|รายงาน/i, Icon: BarChart3, color: "#7C3AED" },
  { match: /notif|\bsms\b|email|twilio|sendgrid|แจ้งเตือน/i, Icon: Bell, color: "#D97706" },
  { match: /microservice|gateway|\bapi\b/i, Icon: Boxes },
  { match: /otp|mfa|2fa|auth|jwt/i, Icon: ShieldCheck },
  { match: /cloud|hosting|server|vps/i, Icon: Cloud },
  { match: /secret|vault|\bkey\b/i, Icon: KeyRound },
];

export function resolveTechIcon(label: string): { Icon: AnyIcon; color?: string } {
  const key = label.trim().toLowerCase();
  const brand = STACK_ICON[key];
  if (brand) return brand;
  const concept = CONCEPT_ICON.find((c) => c.match.test(key));
  if (concept) return { Icon: concept.Icon, color: concept.color };
  return { Icon: Cpu };
}

// A single brand mark sized to sit inline before a label.
export function TechLogo({ label, className }: { label: string; className?: string }) {
  const { Icon, color } = resolveTechIcon(label);
  return <Icon className={className ?? "size-3.5 shrink-0"} style={color ? { color } : undefined} />;
}

// Plain-language Thai one-liner per tech, shown on hover so a non-technical customer
// understands what each item in the stack actually does.
const TECH_DESC: Record<string, string> = {
  "react": "ไลบรารี JavaScript สำหรับสร้างหน้าจอผู้ใช้ (UI) แบบคอมโพเนนต์",
  "react native": "เฟรมเวิร์กสร้างแอปมือถือด้วย React (iOS/Android)",
  "next.js": "เฟรมเวิร์ก React สำหรับเว็บ รองรับ SSR และ SEO",
  "nextjs": "เฟรมเวิร์ก React สำหรับเว็บ รองรับ SSR และ SEO",
  "node.js": "รันไทม์รัน JavaScript ฝั่งเซิร์ฟเวอร์",
  "nodejs": "รันไทม์รัน JavaScript ฝั่งเซิร์ฟเวอร์",
  "nestjs": "เฟรมเวิร์ก Node.js สำหรับสร้าง API แบบมีโครงสร้าง",
  "nest.js": "เฟรมเวิร์ก Node.js สำหรับสร้าง API แบบมีโครงสร้าง",
  "express": "เฟรมเวิร์กเว็บ Node.js ขนาดเบา",
  "golang": "ภาษาโปรแกรมของ Google เน้นความเร็วและงานพร้อมกัน",
  "go": "ภาษาโปรแกรมของ Google เน้นความเร็วและงานพร้อมกัน",
  "python": "ภาษาโปรแกรมยอดนิยม อ่านง่าย ใช้ได้หลากหลาย",
  "php": "ภาษาสคริปต์ฝั่งเซิร์ฟเวอร์สำหรับเว็บ",
  "laravel": "เฟรมเวิร์ก PHP สำหรับสร้างเว็บแอป",
  "graphql": "ภาษา query สำหรับ API ดึงเฉพาะข้อมูลที่ต้องการ",
  "postgresql": "ฐานข้อมูลเชิงสัมพันธ์ (SQL) โอเพนซอร์ส เสถียรสูง",
  "postgres": "ฐานข้อมูลเชิงสัมพันธ์ (SQL) โอเพนซอร์ส เสถียรสูง",
  "mysql": "ฐานข้อมูลเชิงสัมพันธ์ (SQL) ยอดนิยม",
  "mariadb": "ฐานข้อมูล SQL โอเพนซอร์ส (แตกจาก MySQL)",
  "mongodb": "ฐานข้อมูลแบบเอกสาร (NoSQL) เก็บข้อมูลเป็น JSON ยืดหยุ่นสูง",
  "sqlite": "ฐานข้อมูล SQL ขนาดเล็กแบบไฟล์เดียว",
  "redis": "ที่เก็บข้อมูลในหน่วยความจำ ใช้ทำแคช/คิว ความเร็วสูง",
  "elasticsearch": "เครื่องมือค้นหาและวิเคราะห์ข้อมูลขนาดใหญ่",
  "firebase": "แพลตฟอร์ม backend ของ Google (ฐานข้อมูล/auth/hosting)",
  "prisma": "ORM เข้าถึงฐานข้อมูลด้วย TypeScript",
  "docker": "แพ็กแอปเป็นคอนเทนเนอร์ ให้รันได้เหมือนกันทุกที่",
  "kubernetes": "ระบบจัดการคอนเทนเนอร์อัตโนมัติในสเกลใหญ่",
  "k8s": "ระบบจัดการคอนเทนเนอร์อัตโนมัติในสเกลใหญ่",
  "nginx": "เว็บเซิร์ฟเวอร์ / reverse proxy กระจายทราฟฟิก",
  "ubuntu": "ระบบปฏิบัติการ Linux สำหรับเซิร์ฟเวอร์",
  "cloudflare": "CDN + ระบบป้องกัน (WAF/DDoS) หน้าเว็บให้เร็วและปลอดภัย",
  "aws": "บริการคลาวด์ของ Amazon (เซิร์ฟเวอร์/สตอเรจ/ฐานข้อมูล)",
  "amazon web services": "บริการคลาวด์ของ Amazon (เซิร์ฟเวอร์/สตอเรจ/ฐานข้อมูล)",
  "gcp": "บริการคลาวด์ของ Google",
  "google cloud": "บริการคลาวด์ของ Google",
  "digitalocean": "ผู้ให้บริการคลาวด์เซิร์ฟเวอร์",
  "vercel": "แพลตฟอร์ม deploy เว็บ (เหมาะกับ Next.js)",
  "typescript": "JavaScript ที่เพิ่มระบบ type ช่วยลดบั๊ก",
  "tailwind": "เฟรมเวิร์ก CSS แบบ utility-first จัดสไตล์เร็ว",
  "tailwindcss": "เฟรมเวิร์ก CSS แบบ utility-first จัดสไตล์เร็ว",
  "vue": "เฟรมเวิร์ก JavaScript สำหรับสร้าง UI",
  "vue.js": "เฟรมเวิร์ก JavaScript สำหรับสร้าง UI",
  "flutter": "เฟรมเวิร์กสร้างแอปมือถือข้ามแพลตฟอร์ม (Google)",
  "line": "แพลตฟอร์มแชท ใช้ทำ login / แจ้งเตือน",
  "stripe": "บริการรับชำระเงินออนไลน์ระดับสากล",
  "omise": "บริการรับชำระเงินออนไลน์ (Payment Gateway) ของไทย",
  "github": "แหล่งเก็บซอร์สโค้ด (Git) และจัดการเวอร์ชันของโปรเจกต์",
  "github actions": "ระบบ CI/CD อัตโนมัติของ GitHub — ทดสอบ/บิลด์/ดีพลอยทุกครั้งที่แก้โค้ด",
  "githubactions": "ระบบ CI/CD อัตโนมัติของ GitHub — ทดสอบ/บิลด์/ดีพลอยทุกครั้งที่แก้โค้ด",
  "gitlab": "แพลตฟอร์มเก็บโค้ด + CI/CD",
  "jenkins": "เครื่องมือ CI/CD อัตโนมัติ",
  "ghcr": "ที่เก็บ Docker image ของ GitHub (Container Registry)",
  "ecr": "ที่เก็บ Docker image ของ AWS (Elastic Container Registry)",
  "ec2": "เซิร์ฟเวอร์เสมือนของ AWS สำหรับรันแอป/คอนเทนเนอร์",
  "ecs": "บริการรันคอนเทนเนอร์ (Docker) ของ AWS",
  "eks": "บริการ Kubernetes แบบจัดการให้ของ AWS",
  "lambda": "รันโค้ดแบบ serverless ของ AWS (ไม่ต้องดูแลเซิร์ฟเวอร์)",
  "rds": "ฐานข้อมูล (เช่น PostgreSQL) แบบจัดการให้ของ AWS",
  "documentdb": "ฐานข้อมูลแบบเอกสาร (เข้ากันกับ MongoDB) ของ AWS",
  "s3": "ที่เก็บไฟล์/รูปภาพบนคลาวด์ของ AWS",
  "cloudfront": "CDN ของ AWS กระจายเนื้อหาให้โหลดเร็วทั่วโลก",
  "route 53": "บริการจัดการโดเมน/DNS ของ AWS",
  "route53": "บริการจัดการโดเมน/DNS ของ AWS",
  "vpc": "เครือข่ายส่วนตัวเสมือนบน AWS แยกระบบให้ปลอดภัย",
  "alb": "ตัวกระจายโหลดระดับแอป (Application Load Balancer) ของ AWS",
  "secrets manager": "ที่เก็บรหัส/คีย์ลับอย่างปลอดภัยของ AWS",
  "fargate": "รันคอนเทนเนอร์แบบไร้เซิร์ฟเวอร์ของ AWS (ไม่ต้องดูแล VM)",
  "elasticache": "แคชในหน่วยความจำ (Redis) ของ AWS — ตะกร้า/เซสชัน/ค้นหา",
  "cloudwatch": "มอนิเตอร์ · เก็บ Log · แจ้งเตือนระบบ ของ AWS",
  "ses": "บริการส่งอีเมล (ใบเสร็จ/OTP) ของ AWS",
  "sqs": "คิวข้อความเชื่อมไมโครเซอร์วิสของ AWS",
};
const DESC_CONCEPT: { match: RegExp; desc: string }[] = [
  { match: /\bai\b|\bml\b|\bllm\b|openai|anthropic|claude|recommend|แนะนำ|personaliz|embedding|vector/i, desc: "AI ช่วยแนะนำสินค้าและปรับให้เหมาะกับผู้ใช้แต่ละคน" },
  { match: /search|opensearch|meilisearch|typesense|algolia|\bsolr\b|ค้นหา/i, desc: "ระบบค้นหาสินค้าที่รวดเร็วและแม่นยำ" },
  { match: /\bcms\b|strapi|sanity|payload|contentful|wordpress|directus/i, desc: "ระบบจัดการเนื้อหาเว็บไซต์ (CMS)" },
  { match: /analytic|metabase|grafana|bigquery|report|dashboard|วิเคราะห์|รายงาน/i, desc: "ระบบรายงานและวิเคราะห์ข้อมูล" },
  { match: /notif|\bsms\b|email|twilio|sendgrid|แจ้งเตือน/i, desc: "ระบบแจ้งเตือน (อีเมล / SMS / LINE)" },
  { match: /microservice/i, desc: "สถาปัตยกรรมแยกระบบเป็นบริการย่อยที่คุยกันผ่าน API" },
  { match: /\bapi\b|gateway/i, desc: "ช่องทางให้ระบบต่างๆ รับ-ส่งข้อมูลถึงกัน" },
  { match: /otp|mfa|2fa/i, desc: "รหัสผ่านครั้งเดียว (OTP) ยืนยันตัวตนเพิ่มความปลอดภัย" },
  { match: /auth|jwt/i, desc: "ระบบยืนยันตัวตน / จัดการสิทธิ์การเข้าถึง" },
  { match: /payment|promptpay|2c2p|gbprimepay|paypal|line\s?pay|ชำระเงิน/i, desc: "บริการรับชำระเงินออนไลน์ (Payment Gateway)" },
];

export function resolveTechDesc(label: string): string | null {
  const key = label.trim().toLowerCase();
  return TECH_DESC[key] ?? DESC_CONCEPT.find((c) => c.match.test(key))?.desc ?? null;
}

// True only on devices with a real hovering pointer (mouse). Touch devices can't hover,
// so we swap the hover Tooltip for a tap-to-open Popover — otherwise the whole Thai
// glossary is invisible on phones (where most customer share links are opened).
function useHoverCapable() {
  const [hover, setHover] = useState(true); // assume hover on SSR/first paint (matches desktop)
  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setHover(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);
  return hover;
}

// A tech chip: brand logo + label, with a hover (desktop) / tap (mobile) explainer.
export function TechChip({ label, className }: { label: string; className?: string }) {
  const desc = resolveTechDesc(label);
  const hoverCapable = useHoverCapable();
  const chip = (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-tint/12 bg-tint/[0.05] px-2 py-1 text-xs font-medium text-foreground", desc && "cursor-help", className)}>
      <TechLogo label={label} /> {label}
    </span>
  );
  if (!desc) return chip;
  if (hoverCapable) {
    return (
      <TooltipProvider delayDuration={120}>
        <Tooltip>
          <TooltipTrigger asChild><span tabIndex={0} className="outline-none">{chip}</span></TooltipTrigger>
          <TooltipContent side="top" className="max-w-[260px] text-left">
            <div className="font-semibold">{label}</div>
            <div className="mt-0.5 leading-snug text-background/85">{desc}</div>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }
  return (
    <Popover>
      <PopoverTrigger asChild><span tabIndex={0} className="outline-none">{chip}</span></PopoverTrigger>
      <PopoverContent side="top" className="max-w-[260px] p-2.5 text-left">
        <div className="text-xs font-semibold text-foreground">{label}</div>
        <div className="mt-0.5 text-xs leading-snug text-muted-foreground">{desc}</div>
      </PopoverContent>
    </Popover>
  );
}
