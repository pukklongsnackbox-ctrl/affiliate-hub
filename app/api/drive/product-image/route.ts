import dns from "node:dns/promises";
import net from "node:net";
import { safeName } from "@/lib/driveNaming";
import { ensureDrivePath } from "@/lib/server/driveFolders";
import { getGoogleAccessToken } from "@/lib/server/googleAuth";
import { requireUser } from "@/lib/server/requireUser";

// เก็บสำเนารูปสินค้าไว้ใน Google Drive (โฟลเดอร์ รูปสินค้า)
// รับได้ทั้งรูปที่เลือกเอง (data URL) และลิงก์รูปจากหน้าเว็บสินค้า

const FOLDER = "รูปสินค้า";
const MAX_BYTES = 8 * 1024 * 1024;

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  const v = ip.toLowerCase();
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:");
}

async function assertPublicUrl(raw: string): Promise<URL> {
  const url = new URL(raw);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("ลิงก์รูปไม่ถูกต้อง");
  const host = url.hostname;
  if (host === "localhost" || host.endsWith(".local")) throw new Error("ลิงก์รูปใช้ไม่ได้");
  const addresses = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  if (addresses.length === 0 || addresses.some((a) => isPrivateIp(a.address))) {
    throw new Error("ลิงก์รูปใช้ไม่ได้");
  }
  return url;
}

const EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

async function loadImage(image: string): Promise<{ bytes: Buffer; mime: string }> {
  const data = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(image);
  if (data) {
    const bytes = Buffer.from(data[2], "base64");
    if (bytes.length > MAX_BYTES) throw new Error("รูปใหญ่เกินไป");
    return { bytes, mime: data[1].toLowerCase() };
  }
  let url = await assertPublicUrl(image);
  for (let hop = 0; hop < 4; hop++) {
    const res = await fetch(url, { redirect: "manual", headers: { "User-Agent": "Mozilla/5.0" } });
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      if (!next) throw new Error("โหลดรูปไม่สำเร็จ");
      url = await assertPublicUrl(new URL(next, url).toString());
      continue;
    }
    if (!res.ok) throw new Error(`โหลดรูปไม่สำเร็จ (${res.status})`);
    const mime = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!mime.startsWith("image/")) throw new Error("ลิงก์นี้ไม่ใช่รูปภาพ");
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length > MAX_BYTES) throw new Error("รูปใหญ่เกินไป");
    return { bytes, mime };
  }
  throw new Error("โหลดรูปไม่สำเร็จ");
}

export async function POST(request: Request) {
  if (!(await requireUser(request))) {
    return Response.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  }

  let name = "";
  let image = "";
  try {
    const body = await request.json();
    name = String(body.name ?? "");
    image = String(body.image ?? "");
  } catch {
    return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }
  if (!image || image.length > 12_000_000) {
    return Response.json({ error: "ไม่มีรูป" }, { status: 400 });
  }

  try {
    const { bytes, mime } = await loadImage(image);
    const token = await getGoogleAccessToken();
    const folderId = await ensureDrivePath(token, [FOLDER]);
    const fileName = `${safeName(name, "สินค้า")}${EXT[mime] ?? ".jpg"}`;

    const boundary = `b${Date.now().toString(16)}`;
    const meta = JSON.stringify({ name: fileName, parents: [folderId] });
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n`),
      Buffer.from(`--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`),
      bytes,
      Buffer.from(`\r\n--${boundary}--`),
    ]);
    const res = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body,
    });
    if (!res.ok) {
      return Response.json({ error: `บันทึกรูปลง Drive ไม่สำเร็จ (${res.status})` }, { status: 502 });
    }
    const data = await res.json();
    return Response.json({ fileId: data.id });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "เกิดข้อผิดพลาด" }, { status: 500 });
  }
}