"use client";

import { Code2, Cloud } from "lucide-react";
import { FaAws } from "react-icons/fa6";
import type { ShareSysInfoPublic } from "@/lib/projects/share-system-info";
import { DiagramNode, DiagramConn } from "@/components/share/share-diagram-parts";

// "DevOps / CI-CD" view — same design language as โครงสร้างระบบ, but the pipeline flows
// ONE WAY (DiagramConn dir="down"): dev → CI (GitHub Actions: test/scan) → build image →
// registry → CD (Jenkins: deploy) → production. Below, a cloud-services boundary box with
// real AWS service logos. Reference diagram — captioned as such (real infra is per-project).

const INFRA_RE = /docker|ubuntu|linux|kubernetes|k8s|aws|amazon|gcp|google\s?cloud|azure|digitalocean|vps/i;

const CLOUD: { logo: string; label: string; sub: string; accent: string; ring: string }[] = [
  { logo: "ecs", label: "Amazon ECS (Fargate)", sub: "รันคอนเทนเนอร์ไมโครเซอร์วิส", accent: "text-orange-600 dark:text-orange-300", ring: "border-orange-500/30" },
  { logo: "ecr", label: "Amazon ECR", sub: "คลังเก็บ Docker Image", accent: "text-orange-600 dark:text-orange-300", ring: "border-orange-500/30" },
  { logo: "rds", label: "Amazon RDS", sub: "ฐานข้อมูล PostgreSQL", accent: "text-emerald-600 dark:text-emerald-300", ring: "border-emerald-500/30" },
  { logo: "documentdb", label: "Amazon DocumentDB", sub: "ฐานข้อมูลเอกสาร (รองรับ MongoDB)", accent: "text-emerald-600 dark:text-emerald-300", ring: "border-emerald-500/30" },
  { logo: "elasticache", label: "Amazon ElastiCache", sub: "แคช / เซสชัน (Redis)", accent: "text-red-600 dark:text-red-300", ring: "border-red-500/30" },
  { logo: "s3", label: "Amazon S3", sub: "เก็บไฟล์ / รูปสินค้า", accent: "text-sky-600 dark:text-sky-300", ring: "border-sky-500/30" },
  { logo: "cloudfront", label: "Amazon CloudFront", sub: "CDN · เร่งความเร็วทั่วโลก", accent: "text-violet-600 dark:text-violet-300", ring: "border-violet-500/30" },
  { logo: "route53", label: "Amazon Route 53", sub: "DNS · จัดการโดเมน", accent: "text-indigo-600 dark:text-indigo-300", ring: "border-indigo-500/30" },
  { logo: "vpc", label: "Amazon VPC", sub: "เครือข่ายส่วนตัว · แยกโซน (Public/Private)", accent: "text-cyan-600 dark:text-cyan-300", ring: "border-cyan-500/30" },
  { logo: "alb", label: "Application Load Balancer", sub: "กระจายโหลดระดับแอป (L7)", accent: "text-teal-600 dark:text-teal-300", ring: "border-teal-500/30" },
  { logo: "ses", label: "Amazon SES", sub: "ส่งอีเมล ใบเสร็จ / OTP", accent: "text-sky-600 dark:text-sky-300", ring: "border-sky-500/30" },
  { logo: "cloudwatch", label: "Amazon CloudWatch", sub: "มอนิเตอร์ · Log · แจ้งเตือน", accent: "text-pink-600 dark:text-pink-300", ring: "border-pink-500/30" },
  { logo: "secrets manager", label: "AWS Secrets Manager", sub: "เก็บรหัส / คีย์ลับ", accent: "text-amber-600 dark:text-amber-300", ring: "border-amber-500/30" },
];

export function ShareCicdDiagram({ info }: { info: ShareSysInfoPublic }) {
  const infraChips = info.stack.filter((s) => INFRA_RE.test(s));
  const prodChips = infraChips.length ? infraChips : ["Docker", "Ubuntu"];

  return (
    <div className="w-full space-y-8">
      <p className="text-xs leading-relaxed text-muted-foreground">
        ภาพรวมกระบวนการพัฒนา–ส่งมอบ (CI/CD) และบริการคลาวด์ที่ใช้ · เป็นผังอ้างอิงมาตรฐาน ปรับตามการใช้งานจริงของโปรเจกต์ได้
      </p>

      {/* CI/CD pipeline — ONE-WAY flow (dir="down") */}
      <div>
        <div className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
          <Code2 className="size-4 text-muted-foreground" /> กระบวนการ Deploy อัตโนมัติ (CI/CD Pipeline)
        </div>
        <div className="mx-auto max-w-xl"><DiagramNode icon={Code2} label="นักพัฒนา (Developer)" sub="เขียนโค้ด แล้วส่งขึ้น GitHub" accent="text-foreground" ring="border-tint/20" /></div>
        <DiagramConn dir="down" label="ส่งโค้ด (push)" />
        <div className="mx-auto max-w-xl"><DiagramNode logo="GitHub" label="GitHub" sub="แหล่งเก็บซอร์สโค้ด (Source Repository)" accent="text-foreground" ring="border-tint/20" /></div>
        <DiagramConn dir="down" label="เริ่มทำงานอัตโนมัติ" />
        <div className="mx-auto max-w-xl"><DiagramNode logo="GitHub Actions" label="CI — ตรวจ & ทดสอบ" sub="ตรวจโค้ด · ทดสอบ · สแกนช่องโหว่ (Lint · Test · Security Scan)" accent="text-[#2088FF]" ring="border-sky-500/30" /></div>
        <DiagramConn dir="down" label="บิลด์เป็นคอนเทนเนอร์" />
        <div className="mx-auto max-w-xl"><DiagramNode logo="Docker" label="Docker Image → Amazon ECR" sub="แพ็กเป็นคอนเทนเนอร์ เก็บที่ Amazon ECR (Container Registry)" accent="text-[#2496ED]" ring="border-sky-500/30" /></div>
        <DiagramConn dir="down" label="ส่งต่อให้ตัวดีพลอย" />
        <div className="mx-auto max-w-xl"><DiagramNode logo="Jenkins" label="CD — ดีพลอยอัตโนมัติ (Jenkins)" sub="ปล่อยขึ้นระบบอัตโนมัติ + รัน migration ฐานข้อมูล" accent="text-[#D24939]" ring="border-red-500/30" /></div>
        <DiagramConn dir="down" label="รันบนคลาวด์" />
        <div className="mx-auto max-w-xl"><DiagramNode icon={Cloud} label="Production — ระบบที่ให้บริการจริง" sub="รันบนคลาวด์ / เซิร์ฟเวอร์ พร้อมใช้งาน" accent="text-violet-600 dark:text-violet-300" ring="border-violet-500/30" chips={prodChips} /></div>
      </div>

      {/* Cloud services — boundary box mirroring the Infrastructure box, real AWS service logos */}
      <div>
        <div className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
          <FaAws className="size-5" style={{ color: "#FF9900" }} /> บริการคลาวด์ (AWS Cloud)
        </div>
        <div className="rounded-2xl border border-dashed border-tint/30 bg-gradient-to-b from-[#FF9900]/[0.06] to-transparent p-4 sm:p-5">
          <div className="mb-4 inline-flex items-center gap-1.5 rounded-md border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">
            <FaAws className="size-4" /> ผังอ้างอิงมาตรฐาน — เลือกใช้จริงตามความต้องการของระบบ
          </div>
          <div className="grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CLOUD.map((c) => <DiagramNode key={c.logo} logo={c.logo} label={c.label} sub={c.sub} accent={c.accent} ring={c.ring} />)}
          </div>
        </div>
      </div>
    </div>
  );
}
