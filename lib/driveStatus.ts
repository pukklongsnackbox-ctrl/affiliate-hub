import { supabase } from "@/lib/supabase";

export type DriveStatus = { ok: boolean; reason?: string };

// ถามเซิร์ฟเวอร์ว่าเชื่อมต่อ Google Drive อยู่ไหม
export async function checkDriveStatus(): Promise<DriveStatus> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { ok: false, reason: "เซสชันหมดอายุ" };
    const res = await fetch("/api/drive/status", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = await res.json();
    return { ok: Boolean(body.ok), reason: body.reason ?? body.error };
  } catch {
    return { ok: false, reason: "ตรวจสอบไม่สำเร็จ" };
  }
}