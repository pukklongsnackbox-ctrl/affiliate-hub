import AppShell from "@/components/layout/AppShell";
import DashboardWorkspace from "@/components/dashboard/DashboardWorkspace";

export default function DashboardPage() {
  return (
    <AppShell title="ภาพรวม" description="สรุปเงิน คลิป และสิ่งที่ควรทำวันนี้">
      <DashboardWorkspace />
    </AppShell>
  );
}