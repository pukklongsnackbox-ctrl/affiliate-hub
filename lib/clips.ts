import type { DriveKind } from "@/config/drive";
import { buildClipCode } from "@/lib/driveNaming";
import { supabase } from "@/lib/supabase";

// หน้าตาข้อมูลคลิป 1 รายการ (ตรงกับตาราง clips ใน Supabase)
export type Clip = {
  id: string;
  title: string; // รหัสคลิป ระบบตั้งให้อัตโนมัติ เช่น 1612-2026_01
  description: string | null; // คำบรรยายสั้นๆ (ไม่ใส่ก็ได้)
  product_id: string | null; // สินค้าที่รีวิวในคลิปนี้
  script: string | null; // สคริปต์ / บทพูด
  status: string;
  edit_date: string | null;
  publish_at: string | null;
  caption: string | null;
  hashtags: string | null;
  platforms: string[];
  shot_ids: string[]; // ช็อตถ่ายทำที่ใช้ในคลิปนี้
  hook_shot_id: string | null; // ช็อตเปิดคลิป (ฮุก)
  footage_ids: string[]; // ฟุตเทจที่ใช้ตัดคลิปนี้
  clip_seq: number | null;
  video_drive_id: string | null;
  video_drive_url: string | null;
  video_file_name: string | null;
  cover_drive_id: string | null;
  cover_drive_url: string | null;
  cover_file_name: string | null;
  created_at: string;
};

// ข้อมูลที่กรอกเองตอนสร้าง / แก้ไขคลิป
export type NewClip = {
  description: string | null;
  product_id: string | null;
  script: string | null;
  status: string;
  edit_date: string | null;
  publish_at: string | null;
  caption: string | null;
  hashtags: string | null;
  platforms: string[];
  shot_ids: string[];
  hook_shot_id: string | null;
  footage_ids: string[];
};

export async function fetchClips(): Promise<Clip[]> {
  const { data, error } = await supabase
    .from("clips")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as Clip[]).map((c) => ({
    ...c,
    shot_ids: c.shot_ids ?? [],
    footage_ids: c.footage_ids ?? [],
  }));
}

// หาลำดับคลิปถัดไปของวันที่ตัดนั้น (นับรวมคลิปในถังขยะด้วย เพื่อไม่ให้เลขซ้ำ)
export async function nextClipSeq(editDate: string | null): Promise<number> {
  const base = supabase
    .from("clips")
    .select("clip_seq")
    .not("clip_seq", "is", null)
    .order("clip_seq", { ascending: false })
    .limit(1);
  const { data, error } = editDate
    ? await base.eq("edit_date", editDate)
    : await base.is("edit_date", null);
  if (error) throw error;
  const last = (data?.[0] as { clip_seq: number } | undefined)?.clip_seq ?? 0;
  return last + 1;
}

// คลิปเก่าที่ยังไม่มีลำดับ จะกำหนดให้ตอนอัปโหลดไฟล์ครั้งแรก
export async function ensureClipSeq(
  clip: Pick<Clip, "id" | "edit_date" | "clip_seq" | "created_at">
): Promise<number> {
  if (clip.clip_seq !== null && clip.clip_seq !== undefined) {
    return clip.clip_seq;
  }
  const seq = await nextClipSeq(clip.edit_date);
  const { error } = await supabase
    .from("clips")
    .update({
      clip_seq: seq,
      title: buildClipCode({ ...clip, clip_seq: seq }),
    })
    .eq("id", clip.id);
  if (error) throw error;
  return seq;
}

export async function createClip(clip: NewClip): Promise<Clip> {
  const edit_date = clip.edit_date ?? new Date().toLocaleDateString("en-CA");
  const clip_seq = await nextClipSeq(edit_date);
  const title = buildClipCode({
    edit_date,
    created_at: new Date().toISOString(),
    clip_seq,
  });
  const { data, error } = await supabase
    .from("clips")
    .insert({ ...clip, edit_date, clip_seq, title })
    .select()
    .single();
  if (error) throw error;
  return data as Clip;
}

// แก้ไขข้อมูลคลิป (ถ้าเปลี่ยนวันที่ตัด จะให้ลำดับใหม่ของวันนั้น)
export async function updateClip(
  current: Clip,
  patch: NewClip
): Promise<void> {
  const update: Record<string, unknown> = { ...patch };
  if (patch.edit_date !== current.edit_date || current.clip_seq === null) {
    const seq = await nextClipSeq(patch.edit_date);
    update.clip_seq = seq;
    update.title = buildClipCode({
      edit_date: patch.edit_date,
      created_at: current.created_at,
      clip_seq: seq,
    });
  }
  const { error } = await supabase
    .from("clips")
    .update(update)
    .eq("id", current.id);
  if (error) throw error;
}

export async function updateClipStatus(
  id: string,
  status: string
): Promise<void> {
  const { error } = await supabase.from("clips").update({ status }).eq("id", id);
  if (error) throw error;
}

// บันทึกไฟล์ใน Google Drive (คลิปหรือปก) ที่อัปโหลดแล้วลงในคลิปนั้น
export async function attachDriveFile(
  id: string,
  kind: DriveKind,
  fileId: string,
  url: string,
  fileName: string
): Promise<void> {
  const patch =
    kind === "video"
      ? { video_drive_id: fileId, video_drive_url: url, video_file_name: fileName }
      : { cover_drive_id: fileId, cover_drive_url: url, cover_file_name: fileName };
  const { error } = await supabase.from("clips").update(patch).eq("id", id);
  if (error) throw error;
}

// ล้างข้อมูลไฟล์ (คลิปหรือปก) ออกจากคลิป
export async function detachDriveFile(
  id: string,
  kind: DriveKind
): Promise<void> {
  const patch =
    kind === "video"
      ? { video_drive_id: null, video_drive_url: null, video_file_name: null }
      : { cover_drive_id: null, cover_drive_url: null, cover_file_name: null };
  const { error } = await supabase.from("clips").update(patch).eq("id", id);
  if (error) throw error;
}

// ย้ายไปถังขยะ (ไม่ได้ลบจริง ข้อมูลยังอยู่ในฐานข้อมูล)
export async function trashClip(id: string): Promise<void> {
  const { error } = await supabase
    .from("clips")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export function clipErrorMessage(err: unknown): string {
  const e = err as { code?: string; message?: string };
  if (e?.code === "23505") {
    return "รหัสคลิปซ้ำกับคลิปอื่น ลองบันทึกใหม่อีกครั้ง";
  }
  return e?.message
    ? `บันทึกไม่สำเร็จ: ${e.message}`
    : "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง";
}

// แปลงคลิปที่มีอยู่เป็นข้อมูลสำหรับแก้ไข (ใช้เวลาแก้แค่บางช่อง)
export function toNewClip(clip: Clip): NewClip {
  return {
    description: clip.description,
    product_id: clip.product_id,
    script: clip.script,
    status: clip.status,
    edit_date: clip.edit_date,
    publish_at: clip.publish_at,
    caption: clip.caption,
    hashtags: clip.hashtags,
    platforms: clip.platforms,
    shot_ids: clip.shot_ids ?? [],
    hook_shot_id: clip.hook_shot_id,
    footage_ids: clip.footage_ids ?? [],
  };
}

// กำหนดวันลงของคลิป (ใช้ในรายการ "ลงวันนี้")
export async function setClipPublishAt(id: string, iso: string | null): Promise<void> {
  const { error } = await supabase.from("clips").update({ publish_at: iso }).eq("id", id);
  if (error) throw error;
}