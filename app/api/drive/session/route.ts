import { DRIVE_FOLDERS } from "@/config/drive";
import { DRIVE_FOOTAGE_FOLDER } from "@/config/footage";
import { formatDatePart, safeName } from "@/lib/driveNaming";
import { ensureDrivePath } from "@/lib/server/driveFolders";
import { getGoogleAccessToken } from "@/lib/server/googleAuth";
import { requireUser } from "@/lib/server/requireUser";

// ขั้นที่ 1 ของการอัปโหลด: ขอ "ลิงก์อัปโหลดชั่วคราว" จาก Google Drive
// เว็บจะส่งไฟล์ไปที่ลิงก์นั้นตรงๆ (ไม่ผ่านเซิร์ฟเวอร์เรา) จึงอัปโหลดไฟล์ใหญ่ได้

type Body = {
  kind?: string;
  fileName?: string;
  mimeType?: string;
  size?: number;
  productName?: string; // ใช้กับ kind = footage
  shootDate?: string; // 2026-12-19
  year?: string; // ปี ค.ศ. ของคลิป เช่น 2026 (ใช้แยกโฟลเดอร์ตามปี)
};

export async function POST(request: Request) {
  if (!(await requireUser(request))) {
    return Response.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  }

  let body: Body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const { kind, fileName, mimeType, size, productName, shootDate, year } = body;
  if (
    (kind !== "video" && kind !== "cover" && kind !== "footage") ||
    !fileName ||
    !mimeType ||
    typeof size !== "number"
  ) {
    return Response.json({ error: "ข้อมูลไม่ครบ" }, { status: 400 });
  }
  if (kind === "video" && !mimeType.startsWith("video/")) {
    return Response.json({ error: "ไฟล์คลิปต้องเป็นวิดีโอ" }, { status: 400 });
  }
  if (kind === "cover" && !mimeType.startsWith("image/")) {
    return Response.json({ error: "ไฟล์ปกต้องเป็นรูปภาพ" }, { status: 400 });
  }

  if (
    kind === "footage" &&
    !(mimeType.startsWith("video/") || mimeType.startsWith("image/"))
  ) {
    return Response.json({ error: "ฟุตเทจต้องเป็นวิดีโอหรือรูปภาพ" }, { status: 400 });
  }
  if (kind === "footage" && !(shootDate && /^\d{4}-\d{2}-\d{2}$/.test(shootDate))) {
    return Response.json({ error: "วันที่ไม่ถูกต้อง" }, { status: 400 });
  }

  try {
    const token = await getGoogleAccessToken();
    const folderId =
      kind === "footage"
        ? await ensureDrivePath(token, [
            DRIVE_FOOTAGE_FOLDER,
            (shootDate as string).slice(0, 4), // แยกตามปีก่อน หาง่าย
            safeName(productName ?? "", "ไม่ระบุสินค้า"),
            formatDatePart(shootDate as string),
          ])
        : await ensureDrivePath(token, [
            DRIVE_FOLDERS[kind],
            year && /^\d{4}$/.test(year) ? year : String(new Date().getFullYear()),
          ]);
    const origin = request.headers.get("origin") ?? new URL(request.url).origin;

    // ใส่ Origin เพื่อให้เบราว์เซอร์ของเราอัปโหลดตรงไปที่ลิงก์นี้ได้ (CORS)
    const res = await fetch(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json; charset=UTF-8",
          "X-Upload-Content-Type": mimeType,
          "X-Upload-Content-Length": String(size),
          Origin: origin,
        },
        body: JSON.stringify({ name: fileName, parents: [folderId] }),
      }
    );

    const uploadUrl = res.headers.get("location");
    if (!res.ok || !uploadUrl) {
      return Response.json(
        { error: `เริ่มอัปโหลดไม่สำเร็จ (Google ตอบ ${res.status})` },
        { status: 502 }
      );
    }
    return Response.json({ uploadUrl });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "เกิดข้อผิดพลาด" },
      { status: 500 }
    );
  }
}