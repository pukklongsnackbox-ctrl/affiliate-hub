import type { Ad } from "@/lib/ads";
import type { Clip } from "@/lib/clips";
import type { Product } from "@/lib/products";
import type { Sale } from "@/lib/sales";

export type ProductStat = {
  clips: number;
  orders: number;
  salesAmount: number;
  commission: number;
  sampleCost: number;
  adCost: number;
  profit: number; // ค่าคอม - ต้นทุนสินค้า - ค่าแอด
};

// สรุปผลของสินค้า 1 ชิ้น: นับยอดขายที่ผูกสินค้านี้ หรือผูกกับคลิปที่รีวิวสินค้านี้
export function productStat(
  product: Product,
  clips: Clip[],
  sales: Sale[],
  ads: Ad[]
): ProductStat {
  const clipIds = new Set(
    clips.filter((c) => c.product_id === product.id).map((c) => c.id)
  );
  const mine = sales.filter(
    (s) =>
      s.product_id === product.id ||
      (!s.product_id && s.clip_id !== null && clipIds.has(s.clip_id))
  );
  const adCost = ads
    .filter((a) => a.clip_id !== null && clipIds.has(a.clip_id))
    .reduce((sum, a) => sum + a.budget, 0);
  const commission = mine.reduce((sum, s) => sum + s.commission_amount, 0);

  return {
    clips: clipIds.size,
    orders: mine.reduce((sum, s) => sum + s.orders, 0),
    salesAmount: mine.reduce((sum, s) => sum + s.sales_amount, 0),
    commission,
    sampleCost: product.sample_cost,
    adCost,
    profit: commission - product.sample_cost - adCost,
  };
}

// ค่าคอมที่ได้จากแต่ละคลิป (รวมจากยอดขายที่ผูกคลิปนั้น)
export function commissionByClip(sales: Sale[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const s of sales) {
    if (!s.clip_id) continue;
    map.set(s.clip_id, (map.get(s.clip_id) ?? 0) + s.commission_amount);
  }
  return map;
}