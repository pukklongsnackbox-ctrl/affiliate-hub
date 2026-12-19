import { supabase } from "@/lib/supabase";

export type ProductPreview = { image?: string; title?: string | null; error?: string };

// ขอให้เซิร์ฟเวอร์อ่านลิงก์สินค้าแล้วส่งภาพ/ชื่อกลับมา
export async function fetchProductPreview(url: string): Promise<ProductPreview> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
    const res = await fetch("/api/product/preview", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    return (await res.json()) as ProductPreview;
  } catch {
    return { error: "ดึงข้อมูลจากลิงก์ไม่สำเร็จ" };
  }
}