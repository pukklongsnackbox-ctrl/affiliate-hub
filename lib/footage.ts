import { supabase } from "@/lib/supabase";

export type Footage = {
  id: string;
  product_id: string | null;
  shoot_date: string; // 2026-12-19
  seq: number;
  file_name: string;
  drive_file_id: string | null;
  drive_url: string | null;
  mime_type: string | null;
  size: number;
  tags: string[];
  status: string;
  note: string | null;
  link_url: string | null;
  created_at: string;
};

export type NewFootage = Omit<Footage, "id" | "created_at">;

function normalize(row: unknown): Footage {
  const r = row as Footage;
  return { ...r, size: Number(r.size ?? 0), tags: r.tags ?? [] };
}

export async function fetchFootages(): Promise<Footage[]> {
  const { data, error } = await supabase
    .from("footages")
    .select("*")
    .is("deleted_at", null)
    .order("shoot_date", { ascending: false })
    .order("seq", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(normalize);
}

// ลำดับถัดไปของสินค้า+วันนั้น (นับรวมที่อยู่ในถังขยะด้วย กันชื่อไฟล์ซ้ำ)
export async function nextFootageSeq(
  productId: string | null,
  shootDate: string
): Promise<number> {
  let q = supabase
    .from("footages")
    .select("seq")
    .eq("shoot_date", shootDate)
    .order("seq", { ascending: false })
    .limit(1);
  q = productId ? q.eq("product_id", productId) : q.is("product_id", null);
  const { data, error } = await q;
  if (error) throw error;
  return ((data?.[0] as { seq: number } | undefined)?.seq ?? 0) + 1;
}

export async function createFootage(f: NewFootage): Promise<void> {
  const { error } = await supabase.from("footages").insert(f);
  if (error) throw error;
}

export type FootageEdit = Pick<Footage, "tags" | "status" | "note" | "link_url">;

export async function updateFootage(id: string, f: Partial<FootageEdit>): Promise<void> {
  const { error } = await supabase.from("footages").update(f).eq("id", id);
  if (error) throw error;
}

export async function trashFootage(id: string): Promise<void> {
  const { error } = await supabase
    .from("footages")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export function formatSize(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}