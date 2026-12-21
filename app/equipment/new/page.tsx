import { ArrowLeft } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import Button from "@/components/ui/Button";
import EquipmentNewView from "@/components/equipment/EquipmentNewView";

export default function NewEquipmentPage() {
  return (
    <AppShell
      title="เพิ่มอุปกรณ์"
      description="ใส่ชื่อ หมวดหมู่ และราคา ที่เหลือไม่ใส่ก็ได้"
      action={
        <Button href="/equipment" variant="secondary">
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          กลับ
        </Button>
      }
    >
      <EquipmentNewView />
    </AppShell>
  );
}