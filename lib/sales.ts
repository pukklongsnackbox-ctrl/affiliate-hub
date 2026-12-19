import { supabase } from "@/lib/supabase";

export type Sale = {
  id: string;
  clip_id: string | null;
  product_id: string | null;
  platform: string | null;
  order_date: string; // 2026-12-16
  orders: number;
  sales_amount: number;
  commission_amount: number;
  external_key: string | null;
  created_at: string;
};

export type NewSale = {
  clip_id: string | null;
  product_id: string | null;
  platform: string | null;
  order_date: string;
  orders: number;
  sales_amount: number;
  commission_amount: number;
};

function normalize(row: unknown): Sale {
  const r = row as Sale;
  return {
    ...r,
    orders: Number(r.orders),
    sales_amount: Number(r.sales_amount),
    commission_amount: Number(r.commission_amount),
  };
}

export async function fetchSales(): Promise<Sale[]> {
  const { data, error } = await supabase
    .from("sales")
    .select("*")
    .is("deleted_at", null)
    .order("order_date", { ascending: false })
    .order("created_at", { ascending: false })
    .range(0, 4999);
  if (error) throw error;
  return (data ?? []).map(normalize);
}

export async function createSale(s: NewSale): Promise<void> {
  const { error } = await supabase.from("sales").insert(s);
  if (error) throw error;
}

export async function updateSale(id: string, s: NewSale): Promise<void> {
  const { error } = await supabase.from("sales").update(s).eq("id", id);
  if (error) throw error;
}

export async function assignSale(
  id: string,
  clipId: string | null,
  productId: string | null
): Promise<void> {
  const { error } = await supabase
    .from("sales")
    .update({ clip_id: clipId, product_id: productId })
    .eq("id", id);
  if (error) throw error;
}

export async function trashSale(id: string): Promise<void> {
  const { error } = await supabase
    .from("sales")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export type ImportRow = NewSale & { external_key: string };

// นำเข้าหลายแถว: แถวที่เคยนำเข้าแล้ว (external_key ซ้ำ) จะถูกข้าม
export async function importSales(
  rows: ImportRow[]
): Promise<{ inserted: number; skipped: number }> {
  let inserted = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200);
    const { data, error } = await supabase
      .from("sales")
      .upsert(chunk, { onConflict: "external_key", ignoreDuplicates: true })
      .select("id");
    if (error) throw error;
    inserted += data?.length ?? 0;
  }
  return { inserted, skipped: rows.length - inserted };
}

export function monthOfSale(s: Pick<Sale, "order_date">): string {
  return s.order_date.slice(0, 7);
}