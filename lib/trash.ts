import { supabase } from "@/lib/supabase";

export type TrashKind = "clips" | "equipment_items" | "products" | "sales" | "ads" | "footages" | "shots";

export type TrashItem = {
  kind: TrashKind;
  id: string;
  label: string;
  deletedAt: string;
};

export const TRASH_KIND_LABEL: Record<TrashKind, string> = {
  clips: "คลิป",
  equipment_items: "อุปกรณ์",
  products: "สินค้า",
  sales: "ยอดขาย",
  ads: "โฆษณา",
  footages: "ฟุตเทจ",
  shots: "ช็อตถ่ายทำ",
};

type Row = Record<string, unknown> & { id: string; deleted_at: string };

const labelOf: Record<TrashKind, (r: Row) => string> = {
  clips: (r) => `${r.title}${r.description ? ` – ${r.description}` : ""}`,
  equipment_items: (r) => `${r.name} (฿${Number(r.price).toLocaleString("th-TH")})`,
  products: (r) => String(r.name),
  sales: (r) =>
    `${r.order_date} ค่าคอม ฿${Number(r.commission_amount).toLocaleString("th-TH")}`,
  ads: (r) => `${r.start_date} งบ ฿${Number(r.budget).toLocaleString("th-TH")}`,
  footages: (r) => String(r.file_name),
  shots: (r) => `${r.n}. ${r.name}`,
};

export async function listTrash(): Promise<TrashItem[]> {
  const kinds = Object.keys(labelOf) as TrashKind[];
  const results = await Promise.all(
    kinds.map(async (kind) => {
      const { data, error } = await supabase
        .from(kind)
        .select("*")
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return ((data ?? []) as Row[]).map((r) => ({
        kind,
        id: r.id,
        label: labelOf[kind](r),
        deletedAt: r.deleted_at,
      }));
    })
  );
  return results
    .flat()
    .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}

export async function restoreItem(kind: TrashKind, id: string): Promise<void> {
  const { error } = await supabase
    .from(kind)
    .update({ deleted_at: null })
    .eq("id", id);
  if (error) throw error;
}