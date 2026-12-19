import AppShell from "@/components/layout/AppShell";
import StudioWorkspace from "@/components/studio/StudioWorkspace";

export default function StudioPage() {
  return (
    <AppShell title="คอนเทนต์" description="วางแผนโพสต์วันนี้ ไอเดีย สคริปต์ และช็อตถ่ายทำ">
      <StudioWorkspace />
    </AppShell>
  );
}