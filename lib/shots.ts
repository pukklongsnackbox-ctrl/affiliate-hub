import { supabase } from "@/lib/supabase";

export type Shot = {
  id: string;
  n: number; // เลขช็อต
  name: string;
  zone: string | null; // โซน/ห้องที่ถ่าย
  done: boolean; // ถ่ายแล้ว
  created_at: string;
};

export const MAX_CLIPS_PER_SHOT = 3; // ช็อตเดียวใช้ได้ไม่เกินกี่คลิป (กันคลิปซ้ำกันจนโดนจำกัดการเข้าถึง)

export async function fetchShots(): Promise<Shot[]> {
  const { data, error } = await supabase
    .from("shots")
    .select("*")
    .is("deleted_at", null)
    .order("n", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Shot[];
}

export async function createShot(name: string, zone: string | null): Promise<void> {
  const { data } = await supabase
    .from("shots")
    .select("n")
    .order("n", { ascending: false })
    .limit(1);
  const n = ((data?.[0] as { n: number } | undefined)?.n ?? 0) + 1;
  const { error } = await supabase.from("shots").insert({ n, name, zone, done: false });
  if (error) throw error;
}

export async function updateShot(
  id: string,
  patch: Partial<Pick<Shot, "name" | "zone" | "done">>
): Promise<void> {
  const { error } = await supabase.from("shots").update(patch).eq("id", id);
  if (error) throw error;
}

export async function trashShot(id: string): Promise<void> {
  const { error } = await supabase
    .from("shots")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

// นับว่าแต่ละช็อตถูกใช้ในกี่คลิป (ไม่นับคลิปที่ระบุใน excludeClipId)
export function shotUsage(
  clips: { id: string; shot_ids: string[] }[],
  excludeClipId?: string
): Map<string, number> {
  const map = new Map<string, number>();
  for (const c of clips) {
    if (c.id === excludeClipId) continue;
    for (const id of c.shot_ids ?? []) map.set(id, (map.get(id) ?? 0) + 1);
  }
  return map;
}