// Wire types shared by CalendarView orchestrator + the chip/row leaf components.

export type GCalEvent = {
  id: string;
  title: string;
  description?: string;
  start: string;
  end: string;
  location?: string;
  meetLink?: string;
  attendees?: Array<{ email: string; status?: string }>;
  allDay: boolean;
  htmlLink?: string;
};

export type Holiday = {
  id: string;
  name: string;
  date: string;
  endDate: string | null;
  emoji: string | null;
};

export type Leave = {
  id: string;
  userId: string;
  type: string;
  startDate: string;
  endDate: string;
  halfDay: boolean;
  emoji: string | null;
  status?: string;
  reason?: string | null;
  user: { name: string | null; email: string; image: string | null };
};

export type MyTask = {
  id: string;
  title: string;
  dueDate: string;
  status: string;
  priority: string;
  createdAt: string;
  startedAt: string | null;
  project?: { slug: string } | null;
};

export type MyGoal = {
  id: string;
  title: string;
  scope: "WEEKLY" | "MONTHLY" | "QUARTERLY";
  status: string;
  progress: number;
  periodStart: string;
  periodEnd: string;
};

export type CheckinInfo = {
  date: string;
  morning: boolean;
  evening: boolean;
  mood: number | null;
};

export type PersonalEvent = {
  date: string;
  kind: "birthday" | "anniversary";
  years?: number;
};

// กิจกรรม CRM (โทร/ประชุม/งาน/โน้ต/อีเมล) ที่มอบหมายให้ฉัน — overlay บนปฏิทินหลัก
export type CrmActivityEvent = {
  id: string;
  subject: string;
  type: string;
  dueAt: string;
  done: boolean;
  dealId: string | null;
  customerId: string | null;
};
