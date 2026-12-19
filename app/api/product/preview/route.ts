import dns from "node:dns/promises";
import net from "node:net";
import { requireUser } from "@/lib/server/requireUser";


// ดึงภาพและชื่อสินค้าจากลิงก์ (อ่านจากแท็ก og:image / og:title ของหน้าเว็บ)
// ทำได้เฉพาะคนที่ล็อกอิน และห้ามเรียกที่อยู่ภายในเครื่อง/เครือข่ายส่วนตัว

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
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("รองรับเฉพาะลิงก์ที่ขึ้นต้นด้วย http หรือ https");
  }
  const host = url.hostname;
  if (host === "localhost" || host.endsWith(".local")) {
    throw new Error("ลิงก์นี้ใช้ไม่ได้");
  }
  const addresses = net.isIP(host)
    ? [{ address: host }]
    : await dns.lookup(host, { all: true });
  if (addresses.length === 0 || addresses.some((a) => isPrivateIp(a.address))) {
    throw new Error("ลิงก์นี้ใช้ไม่ได้");
  }
  return url;
}

function metaContent(html: string, names: string[]): string | null {
  for (const name of names) {
    const a = new RegExp(
      `<meta[^>]+(?:property|name)=["']${name}["'][^>]*content=["']([^"']+)["']`,
      "i"
    ).exec(html);
    if (a) return a[1];
    const b = new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${name}["']`,
      "i"
    ).exec(html);
    if (b) return b[1];
  }
  return null;
}

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

export async function POST(request: Request) {
  if (!(await requireUser(request))) {
    return Response.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  }

  let raw: unknown;
  try {
    ({ url: raw } = await request.json());
  } catch {
    return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }
  if (typeof raw !== "string" || raw.length > 2000) {
    return Response.json({ error: "ลิงก์ไม่ถูกต้อง" }, { status: 400 });
  }

  try {
    let url = await assertPublicUrl(raw.trim());
    let html = "";
    for (let hop = 0; hop < 5; hop++) {
      const res = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(8000),
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
          "Accept-Language": "th-TH,th;q=0.9,en;q=0.8",
          Accept: "text/html,application/xhtml+xml",
        },
      });
      const location = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && location) {
        url = await assertPublicUrl(new URL(location, url).toString());
        continue;
      }
      html = (await res.text()).slice(0, 600_000);
      break;
    }

    const image = metaContent(html, ["og:image", "twitter:image"]);
    const title = metaContent(html, ["og:title", "twitter:title"]);
    if (!image) {
      return Response.json({
        error:
          "ดึงภาพจากลิงก์นี้ไม่ได้ (บางเว็บไม่อนุญาต) กรุณาเลือกรูปจากเครื่องแทน",
      });
    }
    const imageUrl = new URL(decode(image), url);
    if (imageUrl.protocol !== "https:" && imageUrl.protocol !== "http:") {
      return Response.json({ error: "ภาพจากลิงก์นี้ใช้ไม่ได้" });
    }
    return Response.json({
      image: imageUrl.toString(),
      title: title ? decode(title) : null,
    });
  } catch (err) {
    return Response.json({
      error: err instanceof Error ? err.message : "ดึงข้อมูลจากลิงก์ไม่สำเร็จ",
    });
  }
}