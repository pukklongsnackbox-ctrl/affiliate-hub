import type { Ad } from "@/lib/ads";
import type { Clip } from "@/lib/clips";
import type { Product } from "@/lib/products";

export type Verdict = {
  tone: "good" | "warn" | "bad" | "info";
  label: string;
  advice: string;
};

export type AdMetrics = {
  ctr: number | null; // % คนที่เห็นแล้วกด
  cpc: number | null; // ค่าแอดต่อ 1 คลิก
  cvr: number | null; // % คนที่กดแล้วซื้อ
  roas: number | null; // ยอดขาย ÷ ค่าแอด
  commissionRate: number | null; // % ค่าคอมของสินค้า
  breakEvenRoas: number | null; // ROAS ที่เริ่มเท่าทุน
  estCommission: number | null;
  net: number | null; // ค่าคอมโดยประมาณ - ค่าแอด
  verdict: Verdict;
};

const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

export function adMetrics(ad: Ad, clip?: Clip, product?: Product): AdMetrics {
  const ctr = ad.impressions > 0 ? round((ad.clicks / ad.impressions) * 100, 2) : null;
  const cpc = ad.clicks > 0 ? round(ad.budget / ad.clicks, 2) : null;
  const cvr = ad.clicks > 0 ? round((ad.orders / ad.clicks) * 100, 1) : null;
  const roas = ad.budget > 0 ? round(ad.sales_amount / ad.budget, 2) : null;

  const rate = product && product.commission_rate > 0 ? product.commission_rate : null;
  const breakEvenRoas = rate ? round(100 / rate, 1) : null;
  const estCommission = rate ? round((ad.sales_amount * rate) / 100, 2) : null;
  const net = estCommission !== null ? round(estCommission - ad.budget, 2) : null;

  let verdict: Verdict;
  if (ad.budget <= 0) {
    verdict = { tone: "info", label: "ยังไม่ใส่งบ", advice: "ใส่งบที่ใช้ยิงแอดเพื่อให้ระบบคำนวณ" };
  } else if (ad.clicks < 30 && ad.orders === 0) {
    verdict = {
      tone: "info",
      label: "ข้อมูลยังน้อย",
      advice: "ยังมีคนกดไม่ถึง 30 ครั้ง รอให้แอดวิ่งต่ออีกหน่อยก่อนตัดสินใจ",
    };
  } else if (net === null || breakEvenRoas === null) {
    verdict = {
      tone: "info",
      label: "ยังตัดสินไม่ได้",
      advice: clip
        ? "ผูกคลิปนี้กับสินค้า (ในหน้าลงงาน) เพื่อให้ระบบรู้ค่าคอมและบอกได้ว่าคุ้มไหม"
        : "เลือกคลิปที่ผูกกับสินค้า เพื่อให้ระบบรู้ค่าคอมและบอกได้ว่าคุ้มไหม",
    };
  } else if (net >= 0) {
    verdict = {
      tone: "good",
      label: "คุ้มทุน มีกำไร",
      advice: "ผลดีกว่าจุดคุ้มทุน ลองค่อยๆ เพิ่มงบและดูว่า ROAS ยังไม่ตกหรือไม่",
    };
  } else if (roas !== null && roas >= breakEvenRoas * 0.7) {
    verdict = {
      tone: "warn",
      label: "เกือบคุ้ม",
      advice: "ใกล้จุดคุ้มทุนแล้ว ลองปรับกลุ่มเป้าหมายหรือปกคลิป แล้วดูผลอีกรอบ",
    };
  } else {
    verdict = {
      tone: "bad",
      label: "ขาดทุน",
      advice: "ค่าแอดสูงกว่าค่าคอมที่ได้ แนะนำหยุดหรือปรับก่อน แล้วค่อยลองใหม่ด้วยคลิปอื่น",
    };
  }

  return { ctr, cpc, cvr, roas, commissionRate: rate, breakEvenRoas, estCommission, net, verdict };
}