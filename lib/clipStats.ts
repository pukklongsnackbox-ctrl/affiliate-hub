import type { Clip } from "@/lib/clips";

export type MonthStat = {
  key: string; // เช่น "2026-12"
  label: string; // เช่น "ธันวาคม 2569"
  edited: number; // ตัดกี่คลิป
  published: number; // ลงกี่คลิป
};

function keyOfDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${date.getFullYear()}-${month}`;
}

export function currentMonthKey(): string {
  return keyOfDate(new Date());
}

export function monthLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("th-TH", {
    month: "long",
    year: "numeric",
  });
}

// เดือนของคลิป นับจากวันที่ตัด (ถ้าไม่มีใช้วันที่สร้าง)
export function editMonthKey(clip: Clip): string {
  return clip.edit_date
    ? clip.edit_date.slice(0, 7)
    : keyOfDate(new Date(clip.created_at));
}

// สรุปรายเดือน: นับ "ตัด" ตามวันที่ตัด และนับ "ลง" ตามวันที่ลงจริง (เฉพาะสถานะ ลงแล้ว)
export function buildMonthStats(clips: Clip[]): MonthStat[] {
  const rows = new Map<string, MonthStat>();

  function bump(key: string, field: "edited" | "published") {
    const row = rows.get(key) ?? {
      key,
      label: monthLabel(key),
      edited: 0,
      published: 0,
    };
    row[field] += 1;
    rows.set(key, row);
  }

  for (const clip of clips) {
    if (clip.status !== "ไอเดีย") {
      bump(editMonthKey(clip), "edited");
    }
    if (clip.status === "ลงแล้ว") {
      bump(keyOfDate(new Date(clip.publish_at ?? clip.created_at)), "published");
    }
  }

  return Array.from(rows.values()).sort((a, b) => b.key.localeCompare(a.key));
}