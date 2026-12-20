// Wire types for the public share board (customer-facing). Pure types, no runtime.

export type ShareBoardCol = { key: string; label: string; color: string | null };
export type ShareComment = { id: string; authorName: string | null; authorImage: string | null; body: string; createdAt: string; attachments?: ShareAttachment[] };
export type ShareLinkItem = { label: string | null; url: string };
export type ShareAttachment = { id: string; filename: string; isImage: boolean };
export type ShareSubtask = { id: string; title: string; status: string };
export type ShareReviewItem = { id: string; label: string; status: string; note: string | null };
export type ShareTask = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  board: string | null;
  dueDate: string | null;
  assigneeName: string | null;
  assigneeImage: string | null;
  comments: ShareComment[];
  // Customer acceptance (UAT).
  customerReview?: string | null; // null = ยังไม่ตรวจ, APPROVED, REJECTED
  customerReviewAt?: string | null;
  customerReviewBy?: string | null;
  uatUrl?: string | null;
  reviewItems?: ShareReviewItem[];
  // Extra fields populated only for the focused single-card view (detailed mode).
  code?: string | null;
  boardLabel?: string | null;
  stageLabel?: string | null;
  creatorName?: string | null;
  creatorImage?: string | null;
  assigneeNames?: string[];
  assigneePeople?: { name: string; image: string | null; primary?: boolean }[];
  createdAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  tags?: string[];
  links?: ShareLinkItem[];
  attachments?: ShareAttachment[];
  subtasks?: ShareSubtask[];
};

export type ShareProject = {
  name: string;
  description: string | null;
  color: string | null;
  logoUrl: string | null;
  status: string;
  phase: string;
  endDate: string | null;
  goLiveAt: string | null;
  label: string | null;
};
