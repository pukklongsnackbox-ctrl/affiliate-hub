import AppShell from "@/components/layout/AppShell";
import SalesWorkspace from "@/components/sales/SalesWorkspace";

export default function SalesPage() {
  return (
    <AppShell
      title="ยอดขาย"
      description="นำเข้ารายงานจาก Shopee และดูว่าคลิปไหนทำเงิน"
    >
      <SalesWorkspace />
    </AppShell>
  );
}