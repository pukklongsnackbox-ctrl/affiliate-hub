import { createClient } from "@supabase/supabase-js";

// ตรวจว่าคนที่เรียก API คือผู้ใช้ที่ล็อกอินอยู่จริง (เว็บส่ง token มาใน header Authorization)
// ป้องกันไม่ให้คนนอกใช้ API นี้อัปโหลดไฟล์เข้า Drive ของคุณ
export async function requireUser(request: Request): Promise<boolean> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return false;

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );
  const { data, error } = await supabase.auth.getUser(token);
  return !error && Boolean(data.user);
}