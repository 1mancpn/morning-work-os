import { requireActiveUser } from "@/lib/auth-guard";
import { PageHeader } from "@/components/layout/page-header";
import { InboxView } from "@/components/inbox/inbox-view";

export default async function InboxPage() {
  await requireActiveUser();
  return (
    <div className="space-y-6">
      <PageHeader emoji="mailbox" title="Inbox" description="อีเมล Gmail ของคุณ" />
      <InboxView />
    </div>
  );
}
