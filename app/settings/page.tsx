import AppShell from "@/components/layout/AppShell";
import SettingsWorkspace from "@/components/settings/SettingsWorkspace";

export default function SettingsPage() {
  return (
    <AppShell
      title="ตั้งค่า"
      description="เชื่อมต่อ Drive เทมเพลต สำรองข้อมูล และถังขยะ"
    >
      <SettingsWorkspace />
    </AppShell>
  );
}