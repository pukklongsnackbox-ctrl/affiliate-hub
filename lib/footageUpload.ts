import { fileMime } from "@/lib/mime";
import { buildFootageFileName } from "@/lib/driveNaming";
import { createFootage, nextFootageSeq } from "@/lib/footage";
import { supabase } from "@/lib/supabase";

async function headers(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่");
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: await headers(),
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `เรียกระบบไม่สำเร็จ (${res.status})`);
  return data as T;
}

function put(uploadUrl: string, file: File, onProgress: (p: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("Content-Type", fileMime(file));
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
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
    xhr.onerror = () => reject(new Error("อัปโหลดไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่"));
    xhr.send(file);
  });
}

export type FootageMeta = {
  productId: string | null;
  productName: string;
  shootDate: string;
  tags: string[];
  status: string;
  note: string | null;
  linkUrl: string | null;
};

// อัปโหลดฟุตเทจ 1 ไฟล์ไป Drive (ฟุตเทจ / สินค้า / วันที่) แล้วบันทึกลงฐานข้อมูล
export async function uploadFootageFile(
  file: File,
  meta: FootageMeta,
  onProgress: (percent: number) => void
): Promise<void> {
  const mimeType = fileMime(file);
  if (!mimeType) throw new Error("ไม่รู้จักชนิดไฟล์ กรุณาเลือกไฟล์ภาพหรือวิดีโอ");
  const seq = await nextFootageSeq(meta.productId, meta.shootDate);
  const fileName = buildFootageFileName(meta.shootDate, meta.productName, seq, file.name);

  const { uploadUrl } = await post<{ uploadUrl: string }>("/api/drive/session", {
    kind: "footage",
    fileName,
    mimeType,
    size: file.size,
    productName: meta.productName,
    shootDate: meta.shootDate,
  });
  const fileId = await put(uploadUrl, file, onProgress);
  const { url } = await post<{ fileId: string; url: string }>("/api/drive/finalize", { fileId });

  await createFootage({
    product_id: meta.productId,
    shoot_date: meta.shootDate,
    seq,
    file_name: fileName,
    drive_file_id: fileId,
    drive_url: url,
    mime_type: mimeType,
    size: file.size,
    tags: meta.tags,
    status: meta.status,
    note: meta.note,
    link_url: meta.linkUrl,
  });
}

export type DriveStorage = { ok: boolean; limit: number; usage: number; reason?: string };

export async function fetchDriveStorage(): Promise<DriveStorage> {
  const res = await fetch("/api/drive/storage", { headers: await headers() });
  return (await res.json()) as DriveStorage;
}