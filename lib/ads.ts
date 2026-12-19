import { supabase } from "@/lib/supabase";

export type Ad = {
  id: string;
  clip_id: string | null;
  platform: string;
  start_date: string;
  budget: number;
  impressions: number;
  clicks: number;
  orders: number;
  sales_amount: number;
  note: string | null;
  created_at: string;
};

export type NewAd = {
  clip_id: string | null;
  platform: string;
  start_date: string;
  budget: number;
  impressions: number;
  clicks: number;
  orders: number;
  sales_amount: number;
  note: string | null;
};

function normalize(row: unknown): Ad {
  const r = row as Ad;
  return {
    ...r,
    budget: Number(r.budget),
    impressions: Number(r.impressions),
    clicks: Number(r.clicks),
    orders: Number(r.orders),
    sales_amount: Number(r.sales_amount),
  };
}

export async function fetchAds(): Promise<Ad[]> {
  const { data, error } = await supabase
    .from("ads")
    .select("*")
    .is("deleted_at", null)
    .order("start_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(normalize);
}

export async function createAd(a: NewAd): Promise<void> {
  const { error } = await supabase.from("ads").insert(a);
  if (error) throw error;
}

export async function updateAd(id: string, a: NewAd): Promise<void> {
  const { error } = await supabase.from("ads").update(a).eq("id", id);
  if (error) throw error;
}

export async function trashAd(id: string): Promise<void> {
  const { error } = await supabase
    .from("ads")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}