import { DRIVE_ROOT_FOLDER } from "@/config/drive";

const API = "https://www.googleapis.com/drive/v3";

async function findFolder(
  token: string,
  name: string,
  parentId?: string
): Promise<string | null> {
  const escaped = name.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  let query = `mimeType='application/vnd.google-apps.folder' and name='${escaped}' and trashed=false`;
  if (parentId) query += ` and '${parentId}' in parents`;

  const res = await fetch(
    `${API}/files?q=${encodeURIComponent(query)}&fields=files(id)&pageSize=1`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) {
    throw new Error(`ค้นหาโฟลเดอร์ใน Drive ไม่สำเร็จ (${res.status})`);
  }
  const data = await res.json();
  return data.files?.[0]?.id ?? null;
}

async function createFolder(
  token: string,
  name: string,
  parentId?: string
): Promise<string> {
  const res = await fetch(`${API}/files?fields=id`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name,
      mimeType: "application/vnd.google-apps.folder",
      parents: parentId ? [parentId] : undefined,
    }),
  });
  if (!res.ok) {
    throw new Error(`สร้างโฟลเดอร์ใน Drive ไม่สำเร็จ (${res.status})`);
  }
  const data = await res.json();
  return data.id as string;
}

async function ensureFolder(
  token: string,
  name: string,
  parentId?: string
): Promise<string> {
  const existing = await findFolder(token, name, parentId);
  return existing ?? createFolder(token, name, parentId);
}

// ได้ id ของโฟลเดอร์ย่อย (เช่น "คลิป" หรือ "ปกคลิป") ภายใต้โฟลเดอร์หลักของช่อง ถ้ายังไม่มีจะสร้างให้
export async function ensureDriveFolder(
  token: string,
  subfolder: string
): Promise<string> {
  return ensureDrivePath(token, [subfolder]);
}

// โฟลเดอร์ซ้อนหลายชั้น เช่น ["ฟุตเทจ", "ชื่อสินค้า", "1912-2026"] ถ้าชั้นไหนยังไม่มีจะสร้างให้
export async function ensureDrivePath(
  token: string,
  segments: string[]
): Promise<string> {
  let parent = await ensureFolder(token, DRIVE_ROOT_FOLDER);
  for (const name of segments) {
    parent = await ensureFolder(token, name, parent);
  }
  return parent;
}