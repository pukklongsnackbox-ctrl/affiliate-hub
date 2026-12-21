import { ArrowLeft } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import Button from "@/components/ui/Button";
import NewClipView from "@/components/posts/NewClipView";

export default function NewClipPage() {
  return (
    <AppShell
      title="เพิ่มคลิป"
      description="กรอกทีละส่วน ส่วนไหนยังไม่พร้อมข้ามไปก่อนได้"
      action={
        <Button href="/products" variant="secondary">
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          กลับ
        </Button>
      }
    >
      <NewClipView />
    </AppShell>
  );
}