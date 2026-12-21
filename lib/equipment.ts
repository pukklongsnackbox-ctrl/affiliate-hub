import { supabase } from "@/lib/supabase";

export type EquipmentItem = {
  id: string;
  name: string;
  category: string;
  price: number;
  purchase_channel: string | null;
  purchase_date: string;
  note: string | null;
  product_url: string | null; // ลิงก์สินค้า (ถ้ามี)
  image_url: string | null; // ภาพอุปกรณ์
  product_id: string | null; // ผูกกับสินค้ารีวิวชิ้นเดียวกัน
  created_at: string;
};

export type NewEquipmentItem = {
  name: string;
  category: string;
  price: number;
  purchase_channel: string | null;
  purchase_date: string;
  note: string | null;
  product_url: string | null;
  image_url: string | null;
  product_id: string | null;
};

export async function fetchEquipment(): Promise<EquipmentItem[]> {
  const { data, error } = await supabase
    .from("equipment_items")
    .select("*")
    .is("deleted_at", null)
    .order("purchase_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    ...(row as EquipmentItem),
    price: Number((row as { price: number }).price),
  }));
}

export async function createEquipment(item: NewEquipmentItem): Promise<void> {
  const { error } = await supabase.from("equipment_items").insert(item);
  if (error) throw error;
}

export async function updateEquipment(
  id: string,
  item: NewEquipmentItem
): Promise<void> {
  const { error } = await supabase
    .from("equipment_items")
    .update(item)
    .eq("id", id);
  if (error) throw error;
}

// ย้ายไปถังขยะ (ไม่ได้ลบจริง)
export async function trashEquipment(id: string): Promise<void> {
  const { error } = await supabase
    .from("equipment_items")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export function formatBaht(value: number): string {
  return `฿${value.toLocaleString("th-TH", { maximumFractionDigits: 2 })}`;
}

// สัดส่วน % ของยอดรวม (ปัดเป็น 1 ตำแหน่ง)
export function shareOf(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 1000) / 10 : 0;
}