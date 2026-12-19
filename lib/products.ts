import { supabase } from "@/lib/supabase";

export type Product = {
  id: string;
  name: string;
  brand: string | null;
  price: number;
  commission_rate: number; // เปอร์เซ็นต์ เช่น 8 = 8%
  platform: string | null;
  product_url: string | null;
  sample_cost: number; // ต้นทุนที่ซื้อสินค้ามารีวิว
  image_url: string | null; // ภาพสินค้า (ลิงก์ภาพ หรือรูปที่ย่อแล้ว)
  created_at: string;
};

export type NewProduct = {
  name: string;
  brand: string | null;
  price: number;
  commission_rate: number;
  platform: string | null;
  product_url: string | null;
  sample_cost: number;
  image_url: string | null;
};

function normalize(row: unknown): Product {
  const r = row as Product;
  return {
    ...r,
    price: Number(r.price),
    commission_rate: Number(r.commission_rate),
    sample_cost: Number(r.sample_cost ?? 0),
  };
}

export async function fetchProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(normalize);
}

export async function createProduct(p: NewProduct): Promise<string> {
  const { data, error } = await supabase.from("products").insert(p).select("id").single();
  if (error) throw error;
  return (data as { id: string }).id;
}

export async function updateProduct(id: string, p: NewProduct): Promise<void> {
  const { error } = await supabase.from("products").update(p).eq("id", id);
  if (error) throw error;
}

export async function trashProduct(id: string): Promise<void> {
  const { error } = await supabase
    .from("products")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

// ค่าคอมต่อ 1 ชิ้นโดยประมาณ
export function commissionPerUnit(p: Pick<Product, "price" | "commission_rate">) {
  return Math.round(p.price * p.commission_rate) / 100;
}