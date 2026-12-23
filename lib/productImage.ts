import { supabase } from "@/lib/supabase";

// เก็บสำเนารูปสินค้าไว้ใน Google Drive (โฟลเดอร์ รูปสินค้า) ทำเบื้องหลัง ไม่สำเร็จก็ไม่กระทบการบันทึกสินค้า
export async function savePhotoToDrive(name: string, image: string): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    await fetch("/api/drive/product-image", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ name, image }),
    });
  } catch {
    // ข้ามไป
  }
}