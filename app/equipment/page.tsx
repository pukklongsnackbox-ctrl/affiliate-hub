import AppShell from "@/components/layout/AppShell";
import EquipmentWorkspace from "@/components/equipment/EquipmentWorkspace";

export default function EquipmentPage() {
  return (
    <AppShell
      title="อุปกรณ์"
      description="ของที่ลงทุนซื้อ ยอดรวม และสัดส่วนแต่ละรายการ"
    >
      <EquipmentWorkspace />
    </AppShell>
  );
}