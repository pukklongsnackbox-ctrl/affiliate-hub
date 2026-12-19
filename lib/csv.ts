// ตัวอ่านไฟล์ CSV แบบง่าย (รองรับเครื่องหมายคำพูด / ขึ้นบรรทัดใหม่ในช่อง / คั่นด้วย , ; หรือแท็บ)

export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = [",", ";", "\t"]
    .map((d) => ({ d, n: firstLine.split(d).length }))
    .sort((a, b) => b.n - a.n)[0].d;

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

// "฿1,234.50" -> 1234.5
export function parseNumber(value: string | undefined): number {
  if (!value) return 0;
  const n = Number(value.replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

// รองรับ 2026-12-16, 16/12/2026, 16-12-2026 (มีเวลาต่อท้ายได้) และปี พ.ศ.
export function parseDate(value: string | undefined): string | null {
  if (!value) return null;
  const v = value.trim();
  let y: number, m: number, d: number;
  let match = v.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (match) {
    y = Number(match[1]);
    m = Number(match[2]);
    d = Number(match[3]);
  } else {
    match = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
    if (!match) return null;
    d = Number(match[1]);
    m = Number(match[2]);
    y = Number(match[3]);
  }
  if (y > 2400) y -= 543;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export type ColumnKey =
  | "date"
  | "orders"
  | "sales"
  | "commission"
  | "sub"
  | "product";

// คำที่มักอยู่ในหัวตารางของแต่ละแพลตฟอร์ม (ไม่ครบทุกกรณี จึงมีการเดาจากค่าในคอลัมน์เสริมด้วย)
const COMMON: Record<ColumnKey, string[]> = {
  date: ["วันที่", "date", "เวลาที่", "order time", "time", "created"],
  orders: ["จำนวนออเดอร์", "orders", "order count", "จำนวน", "quantity", "qty", "items sold"],
  sales: ["ยอดขาย", "มูลค่า", "sales", "gmv", "purchase", "amount", "ราคา", "revenue", "payment"],
  commission: ["ค่าคอม", "commission", "รายได้", "earning", "payout", "est."],
  sub: ["sub_id", "subid", "sub id", "sub1", "sub", "รหัสคลิป", "แคมเปญ", "campaign", "tag", "content"],
  product: ["ชื่อสินค้า", "สินค้า", "product name", "product", "item name", "item"],
};

const BY_PLATFORM: Record<string, Partial<Record<ColumnKey, string[]>>> = {
  shopee: {
    date: ["เวลาที่ทำการสั่งซื้อ", "เวลาการสั่งซื้อ", "order time", "purchase time"],
    sales: ["มูลค่าการซื้อ", "purchase value", "ราคา(฿)", "ยอดขาย"],
    commission: ["ค่าคอมมิชชั่นสุทธิ", "คอมมิชชั่นสุทธิ", "net commission", "ค่าคอมมิชชั่นรวม", "total commission"],
    sub: ["sub_id1", "sub id1", "sub_id", "sub id"],
    product: ["ชื่อสินค้า", "item name"],
  },
  tiktok: {
    date: ["order created", "created time", "order time", "create time", "วันที่สร้าง"],
    sales: ["payment amount", "gmv", "order amount", "ยอดชำระ"],
    commission: ["est. commission", "estimated commission", "actual commission", "commission amount", "commission"],
    sub: ["content id", "video id", "campaign", "tag"],
    product: ["product name", "item name", "ชื่อสินค้า"],
    orders: ["quantity", "items sold", "จำนวน"],
  },
};

export function platformFamily(platform: string): "shopee" | "tiktok" | "other" {
  const p = platform.toLowerCase();
  if (p.includes("shopee") || p.includes("ช้อปปี้")) return "shopee";
  if (p.includes("tiktok") || p.includes("ติ๊กตอก") || p.includes("ติ๊ก")) return "tiktok";
  return "other";
}

const looksDate = (v: string) => parseDate(v) !== null;
const looksMoney = (v: string) => /\d/.test(v) && !looksDate(v) && Number.isFinite(parseNumber(v));

// เดาคอลัมน์จาก (1) คำเฉพาะของแพลตฟอร์ม (2) คำทั่วไป (3) ลักษณะของค่าในคอลัมน์ (เช่น เป็นวันที่ / เป็นตัวเลข)
export function guessMapping(
  headers: string[],
  rows: string[][] = [],
  platform = ""
): Record<ColumnKey, number> {
  const lower = headers.map((h) => h.trim().toLowerCase());
  const used = new Set<number>();
  const result = {} as Record<ColumnKey, number>;
  const family = platformFamily(platform);
  const special = family === "other" ? {} : BY_PLATFORM[family];
  const order: ColumnKey[] = ["commission", "sub", "product", "date", "orders", "sales"];

  for (const key of order) {
    const words = [...(special[key] ?? []), ...COMMON[key]];
    let found = -1;
    for (const word of words) {
      const w = word.toLowerCase();
      found = lower.findIndex((h, i) => !used.has(i) && h.includes(w));
      if (found >= 0) break;
    }
    result[key] = found;
    if (found >= 0) used.add(found);
  }

  // ถ้ายังหาไม่เจอ ลองดูค่าจริงในคอลัมน์
  const sample = rows.slice(0, 30);
  const colValues = (i: number) =>
    sample.map((r) => (r[i] ?? "").trim()).filter((v) => v !== "");

  if (result.date < 0) {
    const idx = headers.findIndex((_, i) => {
      if (used.has(i)) return false;
      const vals = colValues(i);
      return vals.length > 0 && vals.filter(looksDate).length / vals.length >= 0.8;
    });
    if (idx >= 0) {
      result.date = idx;
      used.add(idx);
    }
  }
  if (result.commission < 0 || result.sales < 0) {
    // คอลัมน์ตัวเลขที่เหลือ: ค่ามากสุดโดยเฉลี่ย = ยอดขาย, รองลงมา = ค่าคอม
    const numeric = headers
      .map((_, i) => i)
      .filter((i) => {
        if (used.has(i)) return false;
        const vals = colValues(i);
        return vals.length > 0 && vals.filter(looksMoney).length / vals.length >= 0.8;
      })
      .map((i) => {
        const vals = colValues(i).map(parseNumber);
        return { i, avg: vals.reduce((s, v) => s + v, 0) / vals.length };
      })
      .sort((a, b) => b.avg - a.avg);
    if (result.sales < 0 && numeric.length > 0) {
      result.sales = numeric[0].i;
      numeric.shift();
    }
    if (result.commission < 0 && numeric.length > 0) {
      result.commission = numeric[numeric.length - 1].i;
    }
  }
  return result;
}