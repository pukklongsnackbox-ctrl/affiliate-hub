import AppShell from "@/components/layout/AppShell";
import AdsWorkspace from "@/components/ads/AdsWorkspace";

export default function AdsPage() {
  return (
    <AppShell
      title="โฆษณา"
      description="บันทึกการยิงแอด ดูว่าคุ้มไหม และเรียนรู้ไปพร้อมกัน"
    >
      <AdsWorkspace />
    </AppShell>
  );
}