import { CalendarDays, Plus } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import Button from "@/components/ui/Button";
import AllClipsWorkspace from "@/components/posts/AllClipsWorkspace";

export default function AllClipsPage() {
  return (
    <AppShell
      title="คลิปทั้งหมด"
      description="ค้นหา กรอง และดูรายละเอียดทุกคลิป"
      action={
        <div className="flex gap-2">
          <Button href="/posts" variant="secondary">
            <CalendarDays className="h-4 w-4" strokeWidth={1.75} />
            ปฏิทิน
          </Button>
          <Button href="/posts/new">
            <Plus className="h-4 w-4" strokeWidth={2} />
            เพิ่มคลิป
          </Button>
        </div>
      }
    >
      <AllClipsWorkspace />
    </AppShell>
  );
}