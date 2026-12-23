import { fileMime } from "@/lib/mime";
import type { DriveKind } from "@/config/drive";
import {
  attachDriveFile,
  detachDriveFile,
  ensureClipSeq,
  type Clip,
} from "@/lib/clips";
import { buildDriveFileName } from "@/lib/driveNaming";
import { supabase } from "@/lib/supabase";

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่");
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

async function callApi<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error ?? `เรียกระบบไม่สำเร็จ (${res.status})`);
  }
  return data as T;
}

// ส่งไฟล์ไปที่ลิงก์อัปโหลดของ Google Drive โดยตรง พร้อมแจ้งความคืบหน้า (%)
function putFile(
  uploadUrl: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("Content-Type", fileMime(file));

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText).id as string);
        } catch {
          reject(new Error("อ่านผลการอัปโหลดจาก Drive ไม่ได้"));
        }
      } else {
        reject(new Error(`อัปโหลดไป Drive ไม่สำเร็จ (${xhr.status})`));
      }
    };
    xhr.onerror = () =>
      reject(new Error("อัปโหลดไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่"));

    xhr.send(file);
  });
}

// ย้ายไฟล์ใน Drive ไปถังขยะของ Google (กู้คืนได้ภายใน 30 วัน)
export async function trashDriveFile(fileId: string): Promise<void> {
  await callApi("/api/drive/trash", { fileId });
}

type UploadableClip = Pick<
  Clip,
  | "id"
  | "edit_date"
  | "created_at"
  | "clip_seq"
  | "video_drive_id"
  | "cover_drive_id"
>;

// อัปโหลดคลิปหรือปก 1 ไฟล์ไป Google Drive แล้วบันทึกลิงก์ลงฐานข้อมูล
// ถ้าคลิปนั้นมีไฟล์ชนิดเดียวกันอยู่แล้ว (เปลี่ยนไฟล์) ไฟล์เดิมจะถูกย้ายไปถังขยะหลังอัปโหลดใหม่สำเร็จ
export async function uploadClipFile(
  clip: UploadableClip,
  kind: DriveKind,
  file: File,
  onProgress?: (percent: number) => void
): Promise<void> {
  const mimeType = fileMime(file);
  if (!mimeType) {
    throw new Error("ไม่รู้จักชนิดไฟล์ กรุณาเลือกไฟล์ภาพหรือวิดีโอ");
  }

  const clipSeq = await ensureClipSeq(clip);
  const fileName = buildDriveFileName(
    { edit_date: clip.edit_date, created_at: clip.created_at, clip_seq: clipSeq },
    kind,
    file.name
  );

  const { uploadUrl } = await callApi<{ uploadUrl: string }>(
    "/api/drive/session",
    {
      kind,
      fileName,
      mimeType,
      size: file.size,
      year: (clip.edit_date ?? clip.created_at).slice(0, 4), // โฟลเดอร์ตามปี
    }
  );

  const fileId = await putFile(uploadUrl, file, onProgress);

  const { url } = await callApi<{ fileId: string; url: string }>(
    "/api/drive/finalize",
    { fileId }
  );

  await attachDriveFile(clip.id, kind, fileId, url, fileName);

  const oldId = kind === "video" ? clip.video_drive_id : clip.cover_drive_id;
  if (oldId && oldId !== fileId) {
    try {
      await trashDriveFile(oldId);
    } catch {
      // ไฟล์เดิมย้ายไม่สำเร็จ ไม่กระทบไฟล์ใหม่ (ไปลบเองใน Drive ได้)
    }
  }
}

// ลบไฟล์ (คลิปหรือปก) ออกจากคลิป: ย้ายไฟล์ใน Drive ไปถังขยะ แล้วล้างลิงก์ในระบบ
export async function removeClipFile(
  clip: Pick<Clip, "id" | "video_drive_id" | "cover_drive_id">,
  kind: DriveKind
): Promise<void> {
  const fileId = kind === "video" ? clip.video_drive_id : clip.cover_drive_id;
  if (fileId) await trashDriveFile(fileId);
  await detachDriveFile(clip.id, kind);
}