import { ArrowLeft } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import Button from "@/components/ui/Button";
import FootageNewView from "@/components/footage/FootageNewView";

export default function NewFootagePage() {
  return (
    <AppShell
      title="เพิ่มฟุตเทจ"
      description="เลือกสินค้ากับไฟล์ แล้วกดอัปโหลด ระบบจัดโฟลเดอร์ใน Drive ให้เอง"
      action={
        <Button href="/products" variant="secondary">
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          กลับ
        </Button>
      }
    >
      <FootageNewView />
    </AppShell>
  );
}