"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Crown, Phone, Mail, Briefcase, Pencil, Check, X, ChevronUp, ChevronDown, Star, Trash2, Network, LayoutGrid } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserPicker } from "@/components/content/content-inline";
import { ViewSwitcher } from "@/components/common/view-switcher";
import { updateProjectTeam, setProjectMembers } from "@/lib/actions/projects";
import { parseTeamMeta, sortTeam, type TeamPerson, type SortedTeamPerson } from "@/lib/projects/team";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type TeamView = "chart" | "cards";

export function ProjectTeam({
  projectId,
  members,
  ownerId,
  teamMeta = null,
  canManage = false,
  allUsers = [],
}: {
  projectId: string;
  members: TeamPerson[];
  ownerId: string | null;
  teamMeta?: string | null;
  canManage?: boolean;
  allUsers?: { id: string; name: string | null; email: string; image: string | null }[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [view, setView] = useState<TeamView>("chart");
  const meta = useMemo(() => parseTeamMeta(teamMeta), [teamMeta]);
  const sorted = useMemo(() => sortTeam(members, meta), [members, meta]);

  if (editing) {
    return <TeamEditor projectId={projectId} members={members} ownerId={ownerId} initialMeta={teamMeta} allUsers={allUsers} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); router.refresh(); }} />;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">ทีมงานโปรเจกต์ <span className="text-xs font-normal text-muted-foreground">({members.length})</span></h3>
        <div className="flex items-center gap-2">
          {members.length > 0 && (
            <ViewSwitcher<TeamView>
              value={view}
              onChange={setView}
              options={[
                { key: "chart", label: "ผัง", icon: Network },
                { key: "cards", label: "การ์ด", icon: LayoutGrid },
              ]}
            />
          )}
          {canManage && (
            <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={() => setEditing(true)}>
              <Pencil className="size-3.5" /> จัดการทีม
            </Button>
          )}
        </div>
      </div>

      {members.length === 0 ? (
        <p className="rounded-xl border border-dashed border-tint/10 py-10 text-center text-sm text-muted-foreground">ยังไม่มีสมาชิกในโปรเจกต์</p>
      ) : view === "chart" ? (
        <TeamChart people={sorted} />
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {sorted.map((p) => (
            <div key={p.id} className={cn("rounded-xl border bg-tint/[0.02] p-3", p.isLead ? "border-amber-400/40 bg-amber-500/[0.04]" : "border-tint/10")}>
              <div className="flex items-start gap-3">
                <Avatar className="size-11 shrink-0">
                  {p.image && <AvatarImage src={p.image} />}
                  <AvatarFallback className="bg-muted text-sm">{p.name?.[0] ?? "?"}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium text-foreground">{p.name ?? p.email ?? "—"}</span>
                    {p.isLead && <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-200"><Crown className="size-2.5" /> หัวหน้าโปรเจค</span>}
                  </div>
                  {p.roleTitle ? (
                    <div className="mt-0.5 text-xs font-medium text-sky-700 dark:text-sky-300">{p.roleTitle}</div>
                  ) : p.position ? (
                    // ไม่ได้ตั้งตำแหน่งในโปรเจค → ใช้ตำแหน่งบริษัทแทน
                    <div className="mt-0.5 text-xs font-medium text-muted-foreground">{p.position}</div>
                  ) : (
                    <div className="mt-0.5 text-[11px] text-muted-foreground">— ยังไม่ระบุตำแหน่ง —</div>
                  )}
                  {(p.roleTitle && p.position) || p.department ? (
                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Briefcase className="size-3 shrink-0" />
                      <span className="truncate">{p.position || "—"}{p.department ? ` · ${p.department}` : ""}</span>
                    </div>
                  ) : null}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                    {p.phone ? (
                      <a href={`tel:${p.phone}`} className="inline-flex items-center gap-1 font-mono text-emerald-700 hover:underline dark:text-emerald-300"><Phone className="size-3" /> {p.phone}</a>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-muted-foreground"><Phone className="size-3" /> —</span>
                    )}
                    {p.email && <a href={`mailto:${p.email}`} className="inline-flex min-w-0 items-center gap-1 text-muted-foreground hover:underline"><Mail className="size-3 shrink-0" /> <span className="truncate">{p.email}</span></a>}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// แผนกสายพัฒนาถูกกรอกหลายแบบ (Developer / Development / Engineering ฯลฯ) — รวมเป็นกลุ่มเดียว
const DEV_DEPT_ALIASES = new Set(["developer", "development", "engineering", "engineer", "dev", "software", "software engineer", "software developer"]);
function normalizeDept(dept: string | null | undefined): string {
  const d = dept?.trim();
  if (!d) return "";
  return DEV_DEPT_ALIASES.has(d.toLowerCase()) ? "Software Engineer" : d;
}

// ── ผังทีม (org chart) ────────────────────────────────────────────────
// หัวหน้าโปรเจค → รองหัวหน้า → กลุ่มย่อยตามบทบาทในโปรเจค (roleTitle) หรือแผนก
function TeamChart({ people }: { people: SortedTeamPerson[] }) {
  const { lead, deputies, groups } = useMemo(() => {
    const lead = people.find((p) => p.isLead) ?? null;
    const rest = people.filter((p) => p.id !== lead?.id);
    const isDeputy = (p: SortedTeamPerson) => /รองหัวหน้า|deputy/i.test(p.roleTitle);
    const deputies = rest.filter(isDeputy);
    const others = rest.filter((p) => !isDeputy(p));
    // จัดกลุ่ม: ใช้บทบาทในโปรเจคก่อน ถ้าไม่มีใช้แผนก — `others` เรียงตาม order มาแล้ว
    const map = new Map<string, SortedTeamPerson[]>();
    for (const p of others) {
      const key = p.roleTitle?.trim() || normalizeDept(p.department) || "ทีมงาน";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(p);
    }
    return { lead, deputies, groups: [...map.entries()] };
  }, [people]);

  const line = "bg-tint/15";

  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex min-w-fit flex-col items-center">
        {lead && (
          <>
            <PersonNode p={lead} variant="lead" />
            {(deputies.length > 0 || groups.length > 0) && <span className={cn("h-5 w-px", line)} />}
          </>
        )}

        {deputies.length > 0 && (
          <>
            <div className="flex flex-wrap justify-center gap-2.5">
              {deputies.map((p) => <PersonNode key={p.id} p={p} variant="deputy" />)}
            </div>
            {groups.length > 0 && <span className={cn("h-5 w-px", line)} />}
          </>
        )}

        {groups.length > 0 && (
          <div className="relative w-full pt-4">
            {/* บัสแนวนอนเชื่อมทุกกลุ่ม */}
            <span className={cn("absolute left-0 right-0 top-0 mx-auto h-px", line)} style={{ width: "calc(100% - 2rem)" }} />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {groups.map(([title, list]) => (
                <div key={title} className="relative pt-4">
                  {/* เส้นต่อขึ้นไปยังบัส */}
                  <span className={cn("absolute left-1/2 top-0 h-4 w-px -translate-x-1/2", line)} />
                  <div className="rounded-xl border border-tint/10 bg-tint/[0.02] p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-sky-700 dark:text-sky-300">{title}</span>
                      <span className="shrink-0 rounded-full border border-tint/10 bg-tint/5 px-1.5 text-[10px] text-muted-foreground">{list.length}</span>
                    </div>
                    <div className="space-y-1.5">
                      {list.map((p) => <PersonChip key={p.id} p={p} />)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// การ์ดโหนด (หัวหน้า/รองหัวหน้า) — แสดงเด่นกลางผัง
function PersonNode({ p, variant }: { p: SortedTeamPerson; variant: "lead" | "deputy" }) {
  const isLead = variant === "lead";
  const subtitle = p.roleTitle || p.position;
  return (
    <div className={cn(
      "w-60 max-w-[80vw] rounded-xl border px-3 py-2.5 text-center shadow-sm",
      isLead ? "border-amber-400/50 bg-amber-500/[0.06]" : "border-sky-400/40 bg-sky-500/[0.05]",
    )}>
      <div className="flex flex-col items-center gap-1.5">
        <Avatar className={cn("size-12 shrink-0", isLead && "ring-2 ring-amber-400/50")}>
          {p.image && <AvatarImage src={p.image} />}
          <AvatarFallback className="bg-muted text-sm">{p.name?.[0] ?? "?"}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <div className="flex items-center justify-center gap-1">
            {isLead && <Crown className="size-3.5 shrink-0 text-amber-500" />}
            <span className="truncate text-sm font-semibold text-foreground">{p.name ?? p.email ?? "—"}</span>
          </div>
          {subtitle && <div className={cn("mt-0.5 truncate text-xs font-medium", isLead ? "text-amber-700 dark:text-amber-300" : "text-sky-700 dark:text-sky-300")}>{subtitle}</div>}
          {p.position && p.roleTitle && <div className="truncate text-[11px] text-muted-foreground">{p.position}</div>}
          <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 text-[11px]">
            {p.phone && <a href={`tel:${p.phone}`} className="inline-flex items-center gap-1 font-mono text-emerald-700 hover:underline dark:text-emerald-300"><Phone className="size-3" /> {p.phone}</a>}
            {p.email && <a href={`mailto:${p.email}`} className="inline-flex min-w-0 items-center gap-1 text-muted-foreground hover:underline"><Mail className="size-3 shrink-0" /> <span className="truncate">{p.email}</span></a>}
          </div>
        </div>
      </div>
    </div>
  );
}

// แถวสมาชิกภายในกลุ่ม
function PersonChip({ p }: { p: SortedTeamPerson }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-tint/10 bg-background/40 px-2 py-1.5">
      <Avatar className="size-8 shrink-0">
        {p.image && <AvatarImage src={p.image} />}
        <AvatarFallback className="bg-muted text-[10px]">{p.name?.[0] ?? "?"}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-medium text-foreground">{p.name ?? p.email ?? "—"}</div>
        {p.position && <div className="truncate text-[11px] text-muted-foreground">{p.position}</div>}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {p.phone && <a href={`tel:${p.phone}`} title={p.phone} className="text-muted-foreground hover:text-emerald-600 dark:hover:text-emerald-400"><Phone className="size-3.5" /></a>}
        {p.email && <a href={`mailto:${p.email}`} title={p.email} className="text-muted-foreground hover:text-foreground"><Mail className="size-3.5" /></a>}
      </div>
    </div>
  );
}

function TeamEditor({
  projectId,
  members,
  ownerId,
  initialMeta,
  allUsers,
  onClose,
  onSaved,
}: {
  projectId: string;
  members: TeamPerson[];
  ownerId: string | null;
  initialMeta: string | null;
  allUsers: { id: string; name: string | null; email: string; image: string | null }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [pending, start] = useTransition();
  const meta = useMemo(() => parseTeamMeta(initialMeta), [initialMeta]);
  // เรียงเริ่มต้นตามลำดับปัจจุบัน (order ของตำแหน่งในโปรเจค)
  const [rows, setRows] = useState(() =>
    sortTeam(members, meta).map((p) => ({ id: p.id, name: p.name, image: p.image, title: p.roleTitle })),
  );
  const [lead, setLead] = useState<string | null>(meta.lead ?? ownerId);
  const initialMemberIds = useMemo(() => members.filter((m) => m.id !== ownerId).map((m) => m.id).sort().join(","), [members, ownerId]);

  const move = (i: number, dir: -1 | 1) => {
    setRows((rs) => {
      const j = i + dir;
      if (j < 0 || j >= rs.length) return rs;
      const next = [...rs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };
  const setTitle = (id: string, title: string) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, title } : r)));
  const removeRow = (id: string) => { setRows((rs) => rs.filter((r) => r.id !== id)); setLead((l) => (l === id ? null : l)); };
  const addRow = (id: string) => {
    if (rows.some((r) => r.id === id)) return;
    const u = allUsers.find((x) => x.id === id);
    if (!u) return;
    setRows((rs) => [...rs, { id: u.id, name: u.name, image: u.image, title: "" }]);
  };
  const addable = allUsers.filter((u) => !rows.some((r) => r.id === u.id));

  const save = () => {
    start(async () => {
      try {
        // 1) ถ้าสมาชิกเปลี่ยน (เพิ่ม/ลบ) → อัปเดต member ก่อน (owner ไม่นับเป็น member relation)
        const memberIds = rows.map((r) => r.id).filter((id) => id !== ownerId);
        if (memberIds.slice().sort().join(",") !== initialMemberIds) {
          await setProjectMembers(projectId, memberIds);
        }
        // 2) ตำแหน่ง + หัวหน้า
        const roles: Record<string, { title: string; order: number }> = {};
        rows.forEach((r, i) => { roles[r.id] = { title: r.title.trim(), order: i }; });
        const leadValid = lead && rows.some((r) => r.id === lead) ? lead : null;
        await updateProjectTeam(projectId, { lead: leadValid, roles });
        toast.success("บันทึกทีมแล้ว");
        onSaved();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">จัดการทีม — สมาชิก ตำแหน่งในโปรเจค + หัวหน้า</h3>
        <button type="button" onClick={onClose} className="rounded p-1 text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
      </div>
      <p className="text-[11px] text-muted-foreground">ใส่ตำแหน่ง/บทบาทในโปรเจคของแต่ละคน · จัดลำดับด้วยลูกศร (บนสุด=สำคัญสุด) · กดดาวตั้งหัวหน้า · เพิ่ม/ลบสมาชิกได้เลย</p>

      <div className="space-y-1.5">
        {rows.map((r, i) => (
          <div key={r.id} className="flex items-center gap-2 rounded-lg border border-tint/10 bg-tint/[0.02] p-2">
            <div className="flex flex-col">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30"><ChevronUp className="size-3.5" /></button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === rows.length - 1} className="rounded p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30"><ChevronDown className="size-3.5" /></button>
            </div>
            <button type="button" onClick={() => setLead(lead === r.id ? null : r.id)} title="ตั้งเป็นหัวหน้าโปรเจค" className={cn("rounded p-1 transition", lead === r.id ? "text-amber-500" : "text-muted-foreground hover:text-amber-500")}>
              <Star className={cn("size-4", lead === r.id && "fill-amber-400")} />
            </button>
            <Avatar className="size-7 shrink-0">
              {r.image && <AvatarImage src={r.image} />}
              <AvatarFallback className="bg-muted text-[10px]">{r.name?.[0] ?? "?"}</AvatarFallback>
            </Avatar>
            <span className="w-24 shrink-0 truncate text-sm text-foreground sm:w-36">{r.name ?? "—"}</span>
            <Input value={r.title} onChange={(e) => setTitle(r.id, e.target.value)} placeholder="ตำแหน่งในโปรเจค เช่น PM / Dev / Designer" className="h-8 flex-1" />
            <button type="button" onClick={() => removeRow(r.id)} title="เอาออกจากโปรเจค" className="shrink-0 rounded p-1 text-muted-foreground transition hover:text-red-600 dark:hover:text-red-400"><Trash2 className="size-3.5" /></button>
          </div>
        ))}
      </div>

      <div>
        <div className="mb-1 text-[11px] text-muted-foreground">เพิ่มสมาชิกเข้าโปรเจค</div>
        <UserPicker value={null} onChange={(id) => id && addRow(id)} users={addable} />
      </div>

      <div className="flex justify-end gap-2 border-t border-tint/10 pt-3">
        <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={pending}>ยกเลิก</Button>
        <Button type="button" size="sm" className="gap-1.5" onClick={save} disabled={pending}><Check className="size-4" /> {pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
      </div>
    </div>
  );
}
