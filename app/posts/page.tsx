import { Plus } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import Button from "@/components/ui/Button";
import PostsWorkspace from "@/components/posts/PostsWorkspace";

export default function PostsPage() {
  return (
    <AppShell
      title="ลงงาน"
      description="สรุปรายเดือนและปฏิทินคลิป"
      action={
        <Button href="/posts/new">
          <Plus className="h-4 w-4" strokeWidth={2} />
          เพิ่มคลิป
        </Button>
      }
    >
      <PostsWorkspace />
    </AppShell>
  );
}