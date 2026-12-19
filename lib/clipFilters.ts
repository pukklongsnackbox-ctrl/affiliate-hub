import type { Clip } from "@/lib/clips";
import { editMonthKey, monthLabel } from "@/lib/clipStats";

export type SortMode = "newest" | "oldest" | "publish";

export type FilterState = {
  search: string;
  status: string; // "" = ทั้งหมด
  platform: string; // "" = ทุกแพลตฟอร์ม
  month: string; // "" = ทุกเดือน (นับตามวันที่ตัด) เช่น "2026-12"
  sort: SortMode;
};

export const DEFAULT_FILTERS: FilterState = {
  search: "",
  status: "",
  platform: "",
  month: "",
  sort: "newest",
};

// มีตัวกรองเปิดอยู่หรือไม่ (ไม่นับการเรียงลำดับ)
export function isFiltering(f: FilterState): boolean {
  return Boolean(f.search.trim() || f.status || f.platform || f.month);
}

// รายชื่อเดือนที่มีคลิปอยู่ (ใหม่สุดก่อน) ไว้ใส่ในตัวเลือก
export function availableMonths(
  clips: Clip[]
): { key: string; label: string }[] {
  const keys = Array.from(new Set(clips.map(editMonthKey)));
  return keys
    .sort((a, b) => b.localeCompare(a))
    .map((key) => ({ key, label: monthLabel(key) }));
}

function time(value: string): number {
  return new Date(value).getTime();
}

function sortClips(clips: Clip[], mode: SortMode): Clip[] {
  const list = [...clips];
  if (mode === "oldest") {
    return list.sort((a, b) => time(a.created_at) - time(b.created_at));
  }
  if (mode === "publish") {
    // วันที่ลงใกล้สุดก่อน คลิปที่ยังไม่กำหนดวันไปอยู่ท้าย
    return list.sort((a, b) => {
      if (!a.publish_at && !b.publish_at) return 0;
      if (!a.publish_at) return 1;
      if (!b.publish_at) return -1;
      return time(a.publish_at) - time(b.publish_at);
    });
  }
  return list.sort((a, b) => time(b.created_at) - time(a.created_at));
}

export function applyFilters(clips: Clip[], f: FilterState): Clip[] {
  const query = f.search.trim().toLowerCase();

  const matched = clips.filter((clip) => {
    if (f.status && clip.status !== f.status) return false;
    if (f.platform && !clip.platforms.includes(f.platform)) return false;
    if (f.month && editMonthKey(clip) !== f.month) return false;
    if (query) {
      const text = `${clip.title} ${clip.description ?? ""} ${clip.caption ?? ""} ${
        clip.hashtags ?? ""
      }`.toLowerCase();
      if (!text.includes(query)) return false;
    }
    return true;
  });

  return sortClips(matched, f.sort);
}