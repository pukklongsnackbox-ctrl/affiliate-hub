import { Plus } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import Button from "@/components/ui/Button";
import StudioWorkspace from "@/components/studio/StudioWorkspace";

export default function StudioPage() {
  return (
    <AppShell
      title="คอนเทนต์"
      description="ปฏิทินวันลงคลิป วางแผนโพสต์ ไอเดีย และช็อตถ่ายทำ"
      action={
        <Button href="/posts/new">
          <Plus className="h-4 w-4" strokeWidth={2} />
          เพิ่มคลิป
        </Button>
      }
    >
      <StudioWorkspace />
    </AppShell>
  );
}