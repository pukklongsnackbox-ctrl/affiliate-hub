import { supabase } from "@/lib/supabase";

export const BACKUP_TABLES = [
  { table: "clips", label: "คลิป" },
  { table: "products", label: "สินค้า" },
  { table: "sales", label: "ยอดขาย" },
  { table: "ads", label: "โฆษณา" },
  { table: "equipment_items", label: "อุปกรณ์" },
  { table: "footages", label: "ฟุตเทจ" },
  { table: "shots", label: "ช็อตถ่ายทำ" },
  { table: "templates", label: "เทมเพลต" },
] as const;

async function fetchAll(table: string): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .order("created_at", { ascending: true })
      .range(from, from + 999);
    if (error) throw error;
    rows.push(...((data ?? []) as Record<string, unknown>[]));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const stamp = () => new Date().toLocaleDateString("en-CA");

// สำรองข้อมูลทุกตาราง (รวมที่อยู่ในถังขยะ) เป็นไฟล์ JSON ไฟล์เดียว
export async function downloadFullBackup(): Promise<void> {
  const data: Record<string, unknown[]> = {};
  for (const { table } of BACKUP_TABLES) data[table] = await fetchAll(table);
  download(
    `affiliate-hub-backup-${stamp()}.json`,
    JSON.stringify({ exportedAt: new Date().toISOString(), data }, null, 2),
    "application/json"
  );
}

function csvCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = Array.isArray(v) ? v.join(" ") : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// ส่งออกตารางเดียวเป็น CSV เปิดใน Excel ได้ (ภาษาไทยไม่เพี้ยน)
export async function downloadTableCsv(table: string): Promise<void> {
  const rows = await fetchAll(table);
  const headers = rows.length ? Object.keys(rows[0]) : [];
  const lines = [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(",")),
  ];
  download(`${table}-${stamp()}.csv`, "\uFEFF" + lines.join("\r\n"), "text/csv;charset=utf-8");
}