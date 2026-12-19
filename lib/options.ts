import { supabase } from "@/lib/supabase";

// รายการตัวเลือกที่เพิ่มเองได้ (เก็บในตาราง option_lists)
export type OptionKind = "equipment_category" | "purchase_channel" | "brand";

export async function fetchOptions(kind: OptionKind): Promise<string[]> {
  const { data, error } = await supabase
    .from("option_lists")
    .select("name")
    .eq("kind", kind)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => (row as { name: string }).name);
}

export async function addOption(kind: OptionKind, name: string): Promise<void> {
  const { error } = await supabase.from("option_lists").insert({ kind, name });
  // 23505 = มีชื่อนี้อยู่แล้ว ถือว่าไม่เป็นไร
  if (error && (error as { code?: string }).code !== "23505") throw error;
}