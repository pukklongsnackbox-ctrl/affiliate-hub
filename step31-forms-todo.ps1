# Affiliate Hub - Step 31: full-screen to-do day, product picker with photos, year folders, add-product page, pull between equipment and products
# Run this inside the affiliate-hub folder (same level as package.json)

$ErrorActionPreference = "Stop"

if (-not (Test-Path "package.json")) {
  Write-Host "ERROR: package.json not found. Run this script inside the affiliate-hub folder." -ForegroundColor Red
  exit 1
}
if (-not ((Test-Path "lib/todos.ts") -and (Test-Path "components/studio/LibraryTab.tsx"))) {
  Write-Host "ERROR: Step 30 not found. Run step30 first." -ForegroundColor Red
  exit 1
}

function Write-ProjectFile {
  param([string]$Path, [string]$Content)
  $full = Join-Path (Get-Location) $Path
  $dir = Split-Path $full -Parent
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  $utf8NoBom = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::WriteAllText($full, $Content, $utf8NoBom)
  Write-Host ("created: " + $Path) -ForegroundColor Green
}

# ---------- app/api/drive/product-image/route.ts ----------
Write-ProjectFile "app/api/drive/product-image/route.ts" @'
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
'@

# ---------- app/api/drive/session/route.ts ----------
Write-ProjectFile "app/api/drive/session/route.ts" @'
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
'@

# ---------- app/products/new/page.tsx ----------
Write-ProjectFile "app/products/new/page.tsx" @'
import { ArrowLeft } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import Button from "@/components/ui/Button";
import ProductNewView from "@/components/products/ProductNewView";

export default function NewProductPage() {
  return (
    <AppShell
      title="เพิ่มสินค้ารีวิว"
      description="ใส่ชื่อ ลิงก์ และราคาที่ซื้อมารีวิว ที่เหลือไม่ใส่ก็ได้"
      action={
        <Button href="/products" variant="secondary">
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          กลับ
        </Button>
      }
    >
      <ProductNewView />
    </AppShell>
  );
}
'@

# ---------- components/dashboard/DashboardWorkspace.tsx ----------
Write-ProjectFile "components/dashboard/DashboardWorkspace.tsx" @'
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  CalendarDays,
  Camera,
  CheckCircle2,
  Clapperboard,
  ChevronRight,
  Coins,
  Film,
  Send,
  Wallet,
} from "lucide-react";
import type { ReactNode } from "react";
import { fetchAds, type Ad } from "@/lib/ads";
import { fetchClips, type Clip } from "@/lib/clips";
import { currentMonthKey, monthLabel } from "@/lib/clipStats";
import { checkDriveStatus, type DriveStatus } from "@/lib/driveStatus";
import { fetchEquipment, formatBaht, type EquipmentItem } from "@/lib/equipment";
import { formatDate, formatDateTime } from "@/lib/format";
import { commissionByClip } from "@/lib/profit";
import { fetchProducts, type Product } from "@/lib/products";
import { fetchSales, type Sale } from "@/lib/sales";
import { fetchTodos, todoEnd, type Todo } from "@/lib/todos";

const DAY = 86_400_000;

function Tile({
  label,
  value,
  icon,
  tone,
  hint,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  tone?: "good" | "bad";
  hint?: string;
}) {
  return (
    <div className="rounded-[28px] border border-white/70 bg-white/50 p-5 shadow-glass backdrop-blur-2xl">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted">{label}</span>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/70 text-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]">
          {icon}
        </span>
      </div>
      <div
        className={`mt-3 text-2xl font-semibold tracking-tight ${
          tone === "good" ? "text-emerald-600" : tone === "bad" ? "text-red-600" : ""
        }`}
      >
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}

type Tone = "red" | "amber" | "blue" | "grey";
type Notice = { id: string; tone: Tone; text: string; sub?: string; href: string };

const TONE_DOT: Record<Tone, string> = {
  red: "bg-red-500",
  amber: "bg-amber-400",
  blue: "bg-accent",
  grey: "bg-zinc-400",
};
const TONE_ORDER: Record<Tone, number> = { red: 0, amber: 1, blue: 2, grey: 3 };

const pad = (n: number) => String(n).padStart(2, "0");
const dayKeyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export default function DashboardWorkspace() {
  const [clips, setClips] = useState<Clip[] | null>(null);
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [ads, setAds] = useState<Ad[]>([]);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [drive, setDrive] = useState<DriveStatus | null>(null);
  const [error, setError] = useState("");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    Promise.all([
      fetchClips(),
      fetchEquipment(),
      fetchProducts(),
      fetchSales(),
      fetchAds(),
      fetchTodos().catch(() => [] as Todo[]),
    ])
      .then(([c, e, p, s, a, t]) => {
        setClips(c);
        setEquipment(e);
        setProducts(p);
        setSales(s);
        setAds(a);
        setTodos(t);
      })
      .catch(() => setError("โหลดข้อมูลไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง"));
    checkDriveStatus().then(setDrive);
  }, []);

  const data = useMemo(() => {
    if (!clips) return null;
    const month = currentMonthKey();
    const nowDate = new Date();
    const now = nowDate.getTime();
    const today = dayKeyOf(nowDate);

    const monthSales = sales.filter((s) => s.order_date.slice(0, 7) === month);
    const monthCommission = monthSales.reduce((n, s) => n + s.commission_amount, 0);
    const monthAds = ads.filter((a) => a.start_date.slice(0, 7) === month).reduce((n, a) => n + a.budget, 0);
    const published = clips.filter(
      (c) => c.status === "ลงแล้ว" && (c.publish_at ?? c.created_at).slice(0, 7) === month
    ).length;

    const equipmentTotal = equipment.reduce((n, i) => n + i.price, 0);
    const sampleTotal = products.reduce((n, p) => n + p.sample_cost, 0);
    const adTotal = ads.reduce((n, a) => n + a.budget, 0);
    const invested = equipmentTotal + sampleTotal + adTotal;
    const earned = sales.reduce((n, s) => n + s.commission_amount, 0);

    // แจ้งเตือน: ดึงจากปฏิทิน (คลิปที่ตั้งลง + To do) แล้วเติมสิ่งที่ระบบเช็คให้
    const notices: Notice[] = [];
    for (const c of clips) {
      if (c.status === "ลงแล้ว" || !c.publish_at) continue;
      const t = new Date(c.publish_at).getTime();
      const dk = dayKeyOf(new Date(c.publish_at));
      const href = `/studio?clip=${c.id}`;
      if (t < now)
        notices.push({ id: `c-${c.id}`, tone: "red", text: `${c.title} เลยกำหนดลงแล้ว`, sub: formatDateTime(c.publish_at), href });
      else if (dk === today)
        notices.push({ id: `c-${c.id}`, tone: "amber", text: `${c.title} ต้องลงวันนี้`, sub: formatDateTime(c.publish_at), href });
      else if (t - now < 7 * DAY)
        notices.push({ id: `c-${c.id}`, tone: "blue", text: `${c.title} จะลง`, sub: formatDateTime(c.publish_at), href });
    }
    for (const t of todos) {
      if (t.done) continue;
      const end = todoEnd(t);
      if (end < today)
        notices.push({ id: `t-${t.id}`, tone: "red", text: `ค้างอยู่: ${t.title}`, sub: `ถึง ${formatDate(end)}`, href: `/studio?day=${end}` });
      else if (t.start_date <= today)
        notices.push({
          id: `t-${t.id}`,
          tone: "amber",
          text: `วันนี้${t.start_time ? ` ${t.start_time}` : ""}: ${t.title}`,
          sub: end !== t.start_date ? `ถึง ${formatDate(end)}` : undefined,
          href: `/studio?day=${today}`,
        });
      else if (new Date(`${t.start_date}T00:00:00`).getTime() - now < 3 * DAY)
        notices.push({ id: `t-${t.id}`, tone: "blue", text: t.title, sub: formatDate(t.start_date), href: `/studio?day=${t.start_date}` });
    }
    const noFiles = clips.filter((c) => c.status === "พร้อมลง" && (!c.video_drive_url || !c.cover_drive_url));
    if (noFiles.length)
      notices.push({ id: "nofiles", tone: "grey", text: `${noFiles.length} คลิปพร้อมลงแต่ยังไม่มีไฟล์ใน Drive`, href: `/studio?clip=${noFiles[0].id}` });
    const noDate = clips.filter((c) => c.status === "พร้อมลง" && !c.publish_at);
    if (noDate.length)
      notices.push({ id: "nodate", tone: "grey", text: `${noDate.length} คลิปพร้อมลงแต่ยังไม่ตั้งวันลง`, href: `/studio?clip=${noDate[0].id}` });
    const unlinked = sales.filter((s) => !s.clip_id).length;
    if (unlinked) notices.push({ id: "unlinked", tone: "grey", text: `${unlinked} รายการยอดขายยังไม่ผูกกับคลิป`, href: "/sales" });
    notices.sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]);

    const byClip = commissionByClip(sales);
    const top = Array.from(byClip.entries())
      .map(([id, commission]) => ({ clip: clips.find((c) => c.id === id), commission }))
      .filter((x) => x.clip)
      .sort((a, b) => b.commission - a.commission)
      .slice(0, 3);

    return { month, monthCommission, monthAds, published, equipmentTotal, sampleTotal, adTotal, invested, earned, notices, top };
  }, [clips, equipment, products, sales, ads, todos]);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!data) return <p className="text-sm text-muted">กำลังโหลด...</p>;

  const monthNet = data.monthCommission - data.monthAds;
  const net = data.earned - data.invested;
  const paybackPct = data.invested > 0 ? Math.min(100, Math.round((data.earned / data.invested) * 100)) : 0;

  const notices: Notice[] = [...data.notices];
  if (drive && !drive.ok)
    notices.unshift({ id: "drive", tone: "red", text: "การเชื่อมต่อ Google Drive หมดอายุ", sub: "กดเพื่อดูวิธีเชื่อมใหม่", href: "/settings" });
  const urgent = notices.filter((n) => n.tone === "red" || n.tone === "amber").length;
  const shownNotices = showAll ? notices : notices.slice(0, 4);

  return (
    <div className="space-y-5">
      {/* ปุ่มลัด */}
      <div className="grid grid-cols-4 gap-2.5">
        {[
          { href: "/posts/new", label: "เพิ่มคลิป", Icon: Clapperboard },
          { href: "/products/footage/new", label: "เพิ่มฟุตเทจ", Icon: Film },
          { href: "/equipment/new", label: "เพิ่มอุปกรณ์", Icon: Camera },
          { href: "/studio", label: "ปฏิทิน", Icon: CalendarDays },
        ].map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex flex-col items-center gap-1.5 rounded-3xl border border-white/70 bg-white/55 px-1 py-3 text-center text-[11px] font-medium shadow-glass backdrop-blur-2xl transition active:scale-95 sm:text-xs"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-b from-[#9db0ff] to-accent text-white shadow-[0_6px_14px_-6px_rgb(74_108_240/0.8)]">
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
            </span>
            {label}
          </Link>
        ))}
      </div>

      {/* แจ้งเตือน (ย่อ) */}
      <section className="rounded-[28px] border border-white/70 bg-white/55 p-4 shadow-glass backdrop-blur-2xl">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Bell className="h-4 w-4 text-accent" strokeWidth={1.75} />
            แจ้งเตือน
            {urgent > 0 && (
              <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-semibold text-white">{urgent}</span>
            )}
          </h2>
          <Link href="/studio" className="text-xs text-accent hover:underline">
            เปิดปฏิทิน
          </Link>
        </div>
        {notices.length === 0 ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
            ไม่มีอะไรค้าง เรียบร้อยดี
          </p>
        ) : (
          <>
            <ul className="mt-3 space-y-1.5">
              {shownNotices.map((n) => (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    className="flex items-center gap-2.5 rounded-xl bg-white/50 px-3 py-2 text-xs transition hover:bg-white/80"
                  >
                    <span className={`h-2 w-2 shrink-0 rounded-full ${TONE_DOT[n.tone]}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{n.text}</span>
                      {n.sub && <span className="block truncate text-[11px] text-muted">{n.sub}</span>}
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted" strokeWidth={1.75} />
                  </Link>
                </li>
              ))}
            </ul>
            {notices.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAll(!showAll)}
                className="mt-2 text-xs text-accent hover:underline"
              >
                {showAll ? "ย่อรายการ" : `ดูทั้งหมด (${notices.length})`}
              </button>
            )}
          </>
        )}
      </section>

      <p className="text-sm text-muted">สรุปของ {monthLabel(data.month)}</p>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="คลิปที่ลงแล้ว" value={`${data.published}`} icon={<Send className="h-4 w-4" strokeWidth={1.75} />} hint="เดือนนี้" />
        <Tile label="ค่าคอมที่ได้" value={formatBaht(data.monthCommission)} icon={<Coins className="h-4 w-4" strokeWidth={1.75} />} hint="เดือนนี้" />
        <Tile label="ค่าแอด" value={formatBaht(data.monthAds)} icon={<Wallet className="h-4 w-4" strokeWidth={1.75} />} hint="เดือนนี้" />
        <Tile
          label={monthNet >= 0 ? "กำไรเดือนนี้" : "ขาดทุนเดือนนี้"}
          value={formatBaht(Math.abs(monthNet))}
          tone={monthNet >= 0 ? "good" : "bad"}
          icon={<Coins className="h-4 w-4" strokeWidth={1.75} />}
          hint="ค่าคอม − ค่าแอด"
        />
      </div>

      {/* ภาพรวมการลงทุน */}
      <section className="rounded-[32px] border border-white/70 bg-gradient-to-br from-[#c7d2fe]/60 via-white/40 to-[#a7f3d0]/50 p-5 shadow-glass backdrop-blur-2xl md:p-6">
        <p className="text-sm text-muted">ภาพรวมการลงทุนทั้งหมด</p>
        <p className={`mt-1 text-3xl font-semibold tracking-tight ${net >= 0 ? "text-emerald-600" : "text-red-600"}`}>
          {net >= 0 ? "กำไร +" : "ขาดทุน -"}
          {formatBaht(Math.abs(net))}
        </p>
        <div className="mt-4 divide-y divide-white/70 rounded-2xl bg-white/50 px-4 text-sm">
          {[
            ["ค่าอุปกรณ์", data.equipmentTotal],
            ["ค่าสินค้าที่ซื้อมารีวิว", data.sampleTotal],
            ["ค่าแอด", data.adTotal],
          ].map(([label, value]) => (
            <div key={label as string} className="flex items-center justify-between py-2.5">
              <span className="text-muted">{label}</span>
              <span className="font-medium">-{formatBaht(value as number)}</span>
            </div>
          ))}
          <div className="flex items-center justify-between py-2.5">
            <span className="font-medium">รวมลงทุน</span>
            <span className="font-semibold">{formatBaht(data.invested)}</span>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <span className="font-medium">ค่าคอมที่ได้</span>
            <span className="font-semibold text-emerald-600">+{formatBaht(data.earned)}</span>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/70">
            <div className="h-full rounded-full bg-gradient-to-r from-[#8fa3ff] to-[#7be0c3]" style={{ width: `${paybackPct}%` }} />
          </div>
          <span className="shrink-0 text-xs text-muted">คืนทุนแล้ว {paybackPct}%</span>
        </div>
      </section>

      {/* คลิปทำเงิน 3 อันดับ */}
      <section className="rounded-[28px] border border-white/70 bg-white/55 p-4 shadow-glass backdrop-blur-2xl">
        <h2 className="mb-2 text-sm font-semibold">คลิปที่ทำเงินสูงสุด</h2>
        {data.top.length === 0 ? (
          <p className="text-xs text-muted">ยังไม่มียอดขายที่ผูกกับคลิป</p>
        ) : (
          <ol className="space-y-1.5">
            {data.top.map((t, i) => (
              <li key={t.clip!.id} className="flex items-center gap-2.5 rounded-xl bg-white/50 px-3 py-2 text-xs">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[10px] font-semibold text-accent">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{t.clip!.title}</span>
                <span className="shrink-0 font-semibold text-emerald-600">{formatBaht(t.commission)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
'@

# ---------- components/equipment/EquipmentForm.tsx ----------
Write-ProjectFile "components/equipment/EquipmentForm.tsx" @'
"use client";

import { useRef, useState } from "react";
import { ImageDown, ShoppingBag, Upload } from "lucide-react";
import { clearDraft, useDraft } from "@/lib/draft";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Frame from "@/components/ui/Frame";
import Input from "@/components/ui/Input";
import OptionSelect from "@/components/ui/OptionSelect";
import Textarea from "@/components/ui/Textarea";
import { useConfirm } from "@/components/ui/useConfirm";
import ProductThumb from "@/components/products/ProductThumb";
import PullPicker from "@/components/products/PullPicker";
import { createEquipment, fetchEquipment, formatBaht, updateEquipment, type EquipmentItem } from "@/lib/equipment";
import { savePhotoToDrive } from "@/lib/productImage";
import { resizeImageToDataUrl } from "@/lib/image";
import { fetchProductPreview } from "@/lib/productPreview";
import { createProduct, fetchProducts, updateProduct, type Product } from "@/lib/products";

// id สินค้าที่ผูกกับอุปกรณ์อยู่แล้ว (ไว้กรองรายการให้เลือก)
async function fetchLinkedProductIds(): Promise<Set<string>> {
  const all = await fetchEquipment();
  return new Set(all.map((x) => x.product_id).filter((x): x is string => Boolean(x)));
}

type Props = {
  item?: EquipmentItem; // ถ้ามี = แก้ไข
  onDone: () => void;
  onCancel: () => void;
  page?: boolean; // true = แสดงเต็มหน้า
};

export default function EquipmentForm({ item, onDone, onCancel: cancelProp, page }: Props) {
  const dk = item ? null : "equipment-new";
  const onCancel = () => {
    clearDraft(dk);
    cancelProp();
  };
  const { confirm, dialog } = useConfirm();
  const [name, setName] = useDraft(dk, "name", item?.name ?? "");
  const [url, setUrl] = useDraft(dk, "url", item?.product_url ?? "");
  const [image, setImage] = useDraft(dk, "image", item?.image_url ?? "");
  const [category, setCategory] = useDraft(dk, "category", item?.category ?? "");
  const [price, setPrice] = useDraft(dk, "price", item ? String(item.price) : "");
  const [channel, setChannel] = useDraft(dk, "channel", item?.purchase_channel ?? "");
  const [date, setDate] = useDraft(dk, "date", item?.purchase_date ?? new Date().toLocaleDateString("en-CA"));
  const [note, setNote] = useDraft(dk, "note", item?.note ?? "");
  const [asProduct, setAsProduct] = useDraft<boolean>(dk, "asProduct", Boolean(item?.product_id));
  const [fetching, setFetching] = useState(false);
  const [imageNote, setImageNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [pickList, setPickList] = useState<Product[] | null>(null); // สินค้าให้เลือกดึง
  const [pulled, setPulled] = useState<Product | null>(null);

  async function openProductPicker() {
    try {
      const [prods, linked] = await Promise.all([fetchProducts(), fetchLinkedProductIds()]);
      setPickList(prods.filter((p) => !linked.has(p.id)));
    } catch {
      setError("โหลดรายการสินค้าไม่สำเร็จ");
    }
  }

  function pullProduct(id: string) {
    const p = pickList?.find((x) => x.id === id);
    if (!p) return;
    setName(p.name);
    setUrl(p.product_url ?? "");
    setImage(p.image_url ?? "");
    if (!price.trim()) setPrice(String(p.sample_cost || ""));
    setAsProduct(true);
    setPulled(p);
    setPickList(null);
  }

  async function pullFromLink() {
    const link = url.trim();
    if (!link) return setImageNote("วางลิงก์สินค้าในช่องก่อน");
    setFetching(true);
    setImageNote("");
    const result = await fetchProductPreview(link);
    setFetching(false);
    if (result.image) {
      setImage(result.image);
      if (!name.trim() && result.title) setName(result.title);
      setImageNote("ดึงภาพแล้ว");
    } else {
      setImageNote(result.error ?? "ดึงภาพไม่สำเร็จ");
    }
  }

  async function pickFile(file: File) {
    try {
      setImage(await resizeImageToDataUrl(file));
      setImageNote("ใช้รูปที่เลือกแล้ว");
    } catch (err) {
      setImageNote(err instanceof Error ? err.message : "เปิดรูปไม่สำเร็จ");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(price);
    if (!name.trim()) return setError("กรุณาใส่ชื่ออุปกรณ์");
    if (!category) return setError("กรุณาเลือกหมวดหมู่");
    if (!Number.isFinite(amount) || amount < 0) return setError("ราคาต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป");

    if (item) {
      const ok = await confirm({
        title: "บันทึกการแก้ไข?",
        message: `ข้อมูลของ ${item.name} จะถูกเปลี่ยนตามที่คุณแก้ไข`,
        confirmLabel: "บันทึก",
      });
      if (!ok) return;
    }

    setSaving(true);
    setError("");
    try {
      // ใช้เป็นสินค้ารีวิวด้วย -> สร้างสินค้าให้เอง (ต้นทุน 0 เพราะนับเป็นเงินลงทุนอุปกรณ์แล้ว ไม่นับซ้ำ)
      let productId = item?.product_id ?? pulled?.id ?? null;
      // ดึงมาจากสินค้า: ต้นทุนสินค้าตั้งเป็น 0 เพราะราคานี้นับเป็นเงินลงทุนอุปกรณ์แล้ว (กันนับซ้ำ)
      if (pulled && !item) {
        try {
          await updateProduct(pulled.id, {
            name: pulled.name,
            brand: pulled.brand,
            platform: pulled.platform,
            price: pulled.price,
            commission_rate: pulled.commission_rate,
            sample_cost: 0,
            product_url: pulled.product_url,
            image_url: pulled.image_url,
          });
        } catch {
          // ไม่เป็นไร
        }
      }
      if (asProduct && !productId) {
        productId = await createProduct({
          name: name.trim(),
          brand: null,
          platform: null,
          price: 0,
          commission_rate: 0,
          sample_cost: 0,
          product_url: url.trim() || null,
          image_url: image || null,
        });
      }
      if (!asProduct) productId = null;

      const payload = {
        name: name.trim(),
        category,
        price: amount,
        purchase_channel: channel.trim() || null,
        purchase_date: date,
        note: note.trim() || null,
        product_url: url.trim() || null,
        image_url: image || null,
        product_id: productId,
      };
      if (item) {
        await updateEquipment(item.id, payload);
        // อุปกรณ์ที่ผูกกับสินค้า: ให้ชื่อ ลิงก์ รูป ของสินค้าเปลี่ยนตามกัน
        if (productId) {
          try {
            const prod = (await fetchProducts()).find((x) => x.id === productId);
            if (prod) {
              await updateProduct(prod.id, {
                name: payload.name,
                brand: prod.brand,
                platform: prod.platform,
                price: prod.price,
                commission_rate: prod.commission_rate,
                sample_cost: prod.sample_cost,
                product_url: payload.product_url,
                image_url: payload.image_url,
              });
            }
          } catch {
            // ซิงก์ไม่สำเร็จก็ไม่เป็นไร อุปกรณ์บันทึกแล้ว
          }
        }
      }
      else await createEquipment(payload);
      if (payload.image_url && payload.image_url !== (item?.image_url ?? null)) savePhotoToDrive(payload.name, payload.image_url);
      clearDraft(dk);
      onDone();
    } catch (err) {
      const message = (err as { message?: string })?.message;
      setError(message ? `บันทึกไม่สำเร็จ: ${message}` : "บันทึกไม่สำเร็จ");
      setSaving(false);
    }
  }

  return (
    <>
      <Frame page={page} title={item ? "แก้ไขอุปกรณ์" : "เพิ่มอุปกรณ์"} onClose={onCancel}>
        <form onSubmit={handleSubmit} className="space-y-5">
          {!item && (
            <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-white/70 bg-white/50 p-3">
              <Button type="button" variant="secondary" onClick={openProductPicker} disabled={saving}>
                <ShoppingBag className="h-4 w-4" strokeWidth={1.75} />
                ดึงจากสินค้า
              </Button>
              <p className="min-w-0 flex-1 text-xs text-muted">
                {pulled
                  ? `ดึงจาก ${pulled.name} แล้ว ผูกกันให้อัตโนมัติ ต้นทุนสินค้านั้นจะตั้งเป็น 0 กันนับซ้ำ`
                  : "อุปกรณ์ที่เป็นสินค้ารีวิวอยู่แล้ว เลือกจากรายการสินค้าได้เลย ไม่ต้องกรอกใหม่"}
              </p>
            </div>
          )}
          <Field label="ชื่ออุปกรณ์">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น ไมค์ไลฟ์ XYZ"
              disabled={saving}
            />
          </Field>

          <Field label="ลิงก์สินค้า" hint="วางลิงก์แล้วระบบจะดึงรูปมาให้เอง (ไม่ใส่ก็ได้)">
            <Input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onBlur={() => {
                if (!image && url.trim() && !fetching) pullFromLink();
              }}
              placeholder="https://..."
              disabled={saving}
            />
          </Field>

          <div className="flex items-center gap-4 rounded-3xl border border-white/70 bg-white/50 p-3">
            <ProductThumb src={image} alt={name || "อุปกรณ์"} className="h-16 w-16 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted">
                {fetching ? "กำลังดึงรูปจากลิงก์..." : imageNote || (image ? "มีรูปแล้ว" : "ยังไม่มีรูป")}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" variant="secondary" onClick={pullFromLink} disabled={fetching || saving}>
                  <ImageDown className="h-4 w-4" strokeWidth={1.75} />
                  ดึงรูป
                </Button>
                <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} disabled={saving}>
                  <Upload className="h-4 w-4" strokeWidth={1.75} />
                  เลือกรูปเอง
                </Button>
                {image && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setImage("");
                      setImageNote("");
                    }}
                  >
                    ลบรูป
                  </Button>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  e.target.value = "";
                  if (picked) pickFile(picked);
                }}
              />
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <Field label="หมวดหมู่" hint="กดเพิ่มหมวดใหม่ได้ในรายการ">
              <OptionSelect
                kind="equipment_category"
                value={category}
                onChange={setCategory}
                placeholder="เลือกหมวดหมู่"
                addLabel="เพิ่มหมวดหมู่ใหม่"
                disabled={saving}
              />
            </Field>
            <Field label="ราคาที่ซื้อ (บาท)">
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0"
                disabled={saving}
              />
            </Field>
          </div>

          {/* ใช้เป็นสินค้ารีวิวด้วย */}
          <button
            type="button"
            role="switch"
            aria-checked={asProduct}
            onClick={() => setAsProduct(!asProduct)}
            disabled={saving}
            className="flex w-full items-center gap-3 rounded-3xl border border-white/70 bg-white/50 px-4 py-3 text-left"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">ใช้เป็นสินค้ารีวิวด้วย</span>
              <span className="block text-xs text-muted">
                {item?.product_id
                  ? "ผูกกับสินค้ารีวิวแล้ว ชื่อ ลิงก์ และรูปจะเปลี่ยนตามกัน (ปิดเพื่อยกเลิกการผูก)"
                  : "ระบบสร้างสินค้าให้และผูกกันเอง แก้ชื่อ ลิงก์ รูปที่ไหนก็เปลี่ยนตามกัน ราคาไม่ถูกนับซ้ำ"}
              </span>
            </span>
            <span
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${asProduct ? "bg-accent" : "bg-zinc-300"}`}
            >
              <span
                className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${asProduct ? "left-[22px]" : "left-0.5"}`}
              />
            </span>
          </button>

          <details className="rounded-3xl border border-white/70 bg-white/40 p-4">
            <summary className="cursor-pointer list-none text-sm font-medium">
              ตัวเลือกเพิ่มเติม
              <span className="ml-2 font-normal text-muted">ช่องทางที่ซื้อ วันที่ซื้อ หมายเหตุ</span>
            </summary>
            <div className="mt-4 space-y-5">
              <div className="grid gap-5 md:grid-cols-2">
                <Field label="ช่องทางที่ซื้อ">
                  <OptionSelect
                    kind="purchase_channel"
                    value={channel}
                    onChange={setChannel}
                    placeholder="เลือกช่องทางที่ซื้อ"
                    addLabel="เพิ่มช่องทางใหม่"
                    disabled={saving}
                  />
                </Field>
                <Field label="วันที่ซื้อ">
                  <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} disabled={saving} />
                </Field>
              </div>
              <Field label="หมายเหตุ">
                <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} disabled={saving} />
              </Field>
            </div>
          </details>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>
              ยกเลิก
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "กำลังบันทึก..." : item ? "บันทึกการแก้ไข" : "บันทึก"}
            </Button>
          </div>
        </form>
      </Frame>
      {pickList && (
        <PullPicker
          title="เลือกสินค้า"
          description="แสดงเฉพาะสินค้าที่ยังไม่ผูกกับอุปกรณ์"
          items={pickList.map((x) => ({ id: x.id, name: x.name, image: x.image_url, sub: `${x.platform ?? "-"} · ซื้อมารีวิว ${formatBaht(x.sample_cost)}` }))}
          emptyText="ไม่มีสินค้าที่ยังไม่ผูกกับอุปกรณ์"
          onPick={pullProduct}
          onClose={() => setPickList(null)}
        />
      )}
      {dialog}
    </>
  );
}
'@

# ---------- components/posts/ClipCalendar.tsx ----------
Write-ProjectFile "components/posts/ClipCalendar.tsx" @'
"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import SectionCard from "@/components/ui/SectionCard";
import DayModal from "@/components/posts/DayModal";
import type { Clip } from "@/lib/clips";
import { todoCoversDay, type Todo } from "@/lib/todos";
import { monthLabel } from "@/lib/clipStats";

type Props = {
  clips: Clip[];
  todos?: Todo[];
  onOpen: (id: string) => void;
  onTodosChanged?: () => void;
  initialDay?: string | null; // เปิดวันนี้ทันที (เช่นมาจากการแจ้งเตือน)
};

type Basis = "publish" | "edit";

const DOT: Record<string, string> = {
  "ไอเดีย": "bg-zinc-400",
  "ตัดแล้ว": "bg-amber-400",
  "พร้อมลง": "bg-accent",
  "ลงแล้ว": "bg-emerald-500",
};

const WEEK = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

function dayKey(clip: Clip, basis: Basis): string | null {
  if (basis === "edit") return clip.edit_date;
  if (!clip.publish_at) return null;
  const d = new Date(clip.publish_at);
  return keyOf(d.getFullYear(), d.getMonth(), d.getDate());
}

export default function ClipCalendar({ clips, todos = [], onOpen, onTodosChanged = () => {}, initialDay }: Props) {
  const today = new Date();
  const init = initialDay ? new Date(`${initialDay}T00:00:00`) : today;
  const [year, setYear] = useState(init.getFullYear());
  const [month, setMonth] = useState(init.getMonth());
  const [basis, setBasis] = useState<Basis>("publish");
  const [selected, setSelected] = useState<string | null>(initialDay ?? null);

  const byDay = useMemo(() => {
    const map = new Map<string, Clip[]>();
    for (const c of clips) {
      const k = dayKey(c, basis);
      if (!k) continue;
      map.set(k, [...(map.get(k) ?? []), c]);
    }
    return map;
  }, [clips, basis]);

  const first = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(first).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  function shift(delta: number) {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  }

  const todayKey = keyOf(today.getFullYear(), today.getMonth(), today.getDate());
  const noDate = basis === "publish" ? clips.filter((c) => !c.publish_at).length : 0;

  const seg = (active: boolean) =>
    `rounded-full px-4 py-1.5 text-sm transition ${
      active ? "bg-white font-medium text-accent shadow-sm" : "text-muted hover:text-ink"
    }`;

  return (
    <div className="space-y-5">
      <SectionCard title="ปฏิทิน" description="กดที่วันที่เพื่อจด To do และดูคลิปที่ตั้งลง">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => shift(-1)}
              aria-label="เดือนก่อน"
              className="rounded-full p-2 text-muted transition hover:bg-white/70 hover:text-ink"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={1.75} />
            </button>
            <h2 className="min-w-36 text-center text-base font-semibold">
              {monthLabel(`${year}-${pad(month + 1)}`)}
            </h2>
            <button
              type="button"
              onClick={() => shift(1)}
              aria-label="เดือนถัดไป"
              className="rounded-full p-2 text-muted transition hover:bg-white/70 hover:text-ink"
            >
              <ChevronRight className="h-5 w-5" strokeWidth={1.75} />
            </button>
          </div>
          <div className="inline-flex gap-1 rounded-full border border-white/60 bg-white/35 p-1">
            <button type="button" className={seg(basis === "publish")} onClick={() => setBasis("publish")}>
              วันที่ลง
            </button>
            <button type="button" className={seg(basis === "edit")} onClick={() => setBasis("edit")}>
              วันที่ตัด
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-xs text-muted">
          {WEEK.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1.5">
          {cells.map((d, i) => {
            if (d === null) return <div key={i} />;
            const k = keyOf(year, month, d);
            const list = byDay.get(k) ?? [];
            const dayTodos = todos.filter((t) => todoCoversDay(t, k));
            const isSel = k === selected;
            return (
              <button
                key={i}
                type="button"
                onClick={() => setSelected(k)}
                className={`flex min-h-14 flex-col items-center gap-1 rounded-2xl border p-1.5 text-sm transition md:min-h-20 ${
                  isSel
                    ? "border-accent bg-white/90 shadow-sm"
                    : "border-transparent bg-white/35 hover:bg-white/60"
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                    k === todayKey ? "bg-accent font-semibold text-white" : ""
                  }`}
                >
                  {d}
                </span>
                {(list.length > 0 || dayTodos.length > 0) && (
                  <span className="flex flex-wrap justify-center gap-0.5">
                    {dayTodos.length > 0 && (
                      <span
                        className={`h-1.5 w-3 rounded-full ${dayTodos.every((t) => t.done) ? "bg-emerald-300" : "bg-pink-400"}`}
                      />
                    )}
                    {list.slice(0, 4).map((c) => (
                      <span key={c.id} className={`h-1.5 w-1.5 rounded-full ${DOT[c.status] ?? "bg-zinc-400"}`} />
                    ))}
                    {list.length > 4 && <span className="text-[9px] text-muted">+{list.length - 4}</span>}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-3 rounded-full bg-pink-400" />
            To do
          </span>
          {Object.entries(DOT).map(([status, cls]) => (
            <span key={status} className="inline-flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${cls}`} />
              {status}
            </span>
          ))}
        </div>
        {noDate > 0 && (
          <p className="mt-3 text-xs text-muted">
            มี {noDate} คลิปที่ยังไม่กำหนดวันลง (จึงไม่แสดงในปฏิทิน)
          </p>
        )}
      </SectionCard>

      {selected && (
        <DayModal
          dayKey={selected}
          todos={todos.filter((t) => todoCoversDay(t, selected))}
          allTodos={todos}
          onTodosChanged={onTodosChanged}
          dateLabel={new Date(`${selected}T00:00:00`).toLocaleDateString("th-TH", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
          clips={byDay.get(selected) ?? []}
          onClose={() => setSelected(null)}
          onOpenClip={(id) => {
            setSelected(null);
            onOpen(id);
          }}
        />
      )}
    </div>
  );
}
'@

# ---------- components/posts/ClipForm.tsx ----------
Write-ProjectFile "components/posts/ClipForm.tsx" @'
"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, TriangleAlert } from "lucide-react";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import ProductPicker from "@/components/products/ProductPicker";
import Textarea from "@/components/ui/Textarea";
import { useConfirm } from "@/components/ui/useConfirm";
import FilePicker from "@/components/posts/FilePicker";
import FootagePicker from "@/components/footage/FootagePicker";
import ShotPicker from "@/components/studio/ShotPicker";
import { CLIP_STATUSES, PLATFORMS } from "@/config/settings";
import { findBannedWords } from "@/lib/bannedWords";
import {
  clipErrorMessage,
  createClip,
  fetchClips,
  updateClip,
  type Clip,
  type NewClip,
} from "@/lib/clips";
import { uploadClipFile } from "@/lib/driveUpload";
import { fetchFootages, type Footage } from "@/lib/footage";
import { toDateTimeLocal } from "@/lib/format";
import { fetchProducts, type Product } from "@/lib/products";
import { fetchShots, shotUsage, type Shot } from "@/lib/shots";
import { fetchTemplates, type Template } from "@/lib/templates";
import { fileMime } from "@/lib/mime";
import { clearDraft, useDraft } from "@/lib/draft";
import { enqueueUploads } from "@/lib/uploadQueue";

type Props = {
  clip?: Clip; // ถ้ามี = โหมดแก้ไขคลิปเดิม ถ้าไม่มี = สร้างคลิปใหม่
  onDone: (notice?: string) => void;
  onCancel?: () => void;
};

function todayLocal(): string {
  return new Date().toLocaleDateString("en-CA");
}

export default function ClipForm({ clip, onDone, onCancel: cancelProp }: Props) {
  const editing = Boolean(clip);
  const dk = clip ? null : "clip-new";
  const onCancel = cancelProp
    ? () => {
        clearDraft(dk);
        cancelProp();
      }
    : undefined;
  const { confirm, dialog } = useConfirm();

  const [description, setDescription] = useDraft(dk, "description", clip?.description ?? "");
  const [productId, setProductId] = useDraft(dk, "productId", clip?.product_id ?? "");
  const [products, setProducts] = useState<Product[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);

  const [shots, setShots] = useState<Shot[]>([]);
  const [allClips, setAllClips] = useState<Clip[]>([]);
  const [footages, setFootages] = useState<Footage[]>([]);
  const [shotIds, setShotIds] = useDraft<string[]>(dk, "shotIds", clip?.shot_ids ?? []);
  const [hookId, setHookId] = useDraft(dk, "hookId", clip?.hook_shot_id ?? "");
  const [footageIds, setFootageIds] = useDraft<string[]>(dk, "footageIds", clip?.footage_ids ?? []);

  useEffect(() => {
    fetchProducts().then(setProducts).catch(() => setProducts([]));
    fetchTemplates().then(setTemplates).catch(() => setTemplates([]));
    fetchShots().then(setShots).catch(() => setShots([]));
    fetchClips().then(setAllClips).catch(() => setAllClips([]));
    fetchFootages().then(setFootages).catch(() => setFootages([]));
  }, []);
  const usage = useMemo(() => shotUsage(allClips, clip?.id), [allClips, clip?.id]);

  // เปิดจากหน้าสินค้า (/posts/new?product=ID) -> เลือกสินค้านั้นให้เลย
  useEffect(() => {
    if (clip) return;
    try {
      const p = new URLSearchParams(window.location.search).get("product");
      if (p) setProductId(p);
    } catch {
      // อ่านลิงก์ไม่ได้ก็ข้าม
    }
  }, [clip, setProductId]);
  // ไม่ถามวันที่ตัดคลิปแล้ว: ใช้วันที่สร้างเป็นรหัส/ชื่อไฟล์อัตโนมัติ (คลิปเดิมใช้ค่าเดิม)
  const editDate = clip?.edit_date ?? todayLocal();
  const [publishAt, setPublishAt] = useDraft(dk, "publishAt", 
    toDateTimeLocal(clip?.publish_at ?? null)
  );
  const [status, setStatus] = useDraft(dk, "status", clip?.status ?? "พร้อมลง");
  const [platforms, setPlatforms] = useDraft<string[]>(dk, "platforms", clip?.platforms ?? []);
  // แคปชั่นและแฮชแท็กรวมเป็นช่องเดียว (คลิปเก่าที่แยกไว้ จะถูกรวมให้ตอนเปิดแก้ไข)
  const [caption, setCaption] = useDraft(dk, "caption", 
    [clip?.caption, clip?.hashtags].filter((x) => x && x.trim()).join("\n\n")
  );
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  const bannedHits = useMemo(
    () => findBannedWords(caption),
    [caption]
  );

  // ตรวจชนิดไฟล์เอง (ไม่ใช้ accept เพราะ iPhone จะแปลงไฟล์ก่อนส่งทำให้ช้ามาก)
  function pick(file: File | null, prefix: string, set: (f: File | null) => void, label: string) {
    if (file && !fileMime(file).startsWith(prefix)) {
      setError(`ไฟล์${label}ต้องเป็น${prefix === "image/" ? "รูปภาพ" : "วิดีโอ"}`);
      return;
    }
    setError("");
    set(file);
  }

  function togglePlatform(name: string) {
    setPlatforms((prev) =>
      prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name]
    );
  }

  function buildPayload(): NewClip {
    return {
      description: description.trim() || null,
      product_id: productId || null,
      script: clip?.script ?? null,
      status,
      edit_date: editDate,
      publish_at: publishAt ? new Date(publishAt).toISOString() : null,
      caption: caption.trim() || null,
      hashtags: null,
      platforms,
      shot_ids: shotIds,
      hook_shot_id: hookId || null,
      footage_ids: footageIds,
    };
  }

  async function saveEdit(current: Clip) {
    const ok = await confirm({
      title: "บันทึกการแก้ไข?",
      message: `ข้อมูลของคลิป ${current.title} จะถูกเปลี่ยนตามที่คุณแก้ไข`,
      confirmLabel: "บันทึก",
    });
    if (!ok) return;

    setSaving(true);
    setError("");
    try {
      await updateClip(current, buildPayload());
      onDone();
    } catch (err) {
      setError(clipErrorMessage(err));
      setSaving(false);
    }
  }

  async function createNew() {
    setSaving(true);
    setError("");
    setProgress("");

    let created: Clip;
    try {
      created = await createClip(buildPayload());
    } catch (err) {
      setError(clipErrorMessage(err));
      setSaving(false);
      return;
    }

    // อัปโหลดไฟล์เบื้องหลัง: บันทึกคลิปเสร็จก็ไปหน้าอื่นได้เลย
    const jobs: {
      label: string;
      run: (onProgress: (percent: number) => void) => Promise<void>;
    }[] = [];
    if (coverFile) {
      jobs.push({
        label: `${created.title} · ปก`,
        run: (p) => uploadClipFile(created, "cover", coverFile, p),
      });
    }
    if (videoFile) {
      jobs.push({
        label: `${created.title} · คลิป`,
        run: (p) => uploadClipFile(created, "video", videoFile, p),
      });
    }
    let notice: string | undefined;
    if (jobs.length > 0) {
      enqueueUploads(jobs);
      notice =
        "บันทึกคลิปแล้ว กำลังอัปโหลดไฟล์ไป Google Drive เบื้องหลัง ดูความคืบหน้าที่กล่องมุมขวาล่าง (อย่าปิดแท็บเบราว์เซอร์จนกว่าจะเสร็จ)";
    }

    clearDraft(dk);
    setSaving(false);
    onDone(notice);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (clip) {
      await saveEdit(clip);
    } else {
      await createNew();
    }
  }

  const captionTemplates = templates;

  const body = (
    <>
      {!editing && (
        <section className="rounded-[28px] border border-white/70 bg-white/55 p-5 shadow-glass backdrop-blur-2xl">
          <h2 className="mb-1 text-base font-semibold">1. เลือกไฟล์</h2>
          <p className="mb-4 text-sm text-muted">
            ส่งไป Google Drive ให้เอง ตั้งชื่อไฟล์ให้อัตโนมัติ (ข้ามไปเลือกทีหลังได้)
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <FilePicker
              label="ปกคลิป"
              accept=""
              file={coverFile}
              onChange={(f) => pick(f, "image/", setCoverFile, "ปก")}
              hint="รูปภาพ (แนะนำแนวตั้ง)"
              disabled={saving}
            />
            <FilePicker
              label="ไฟล์คลิป"
              accept=""
              file={videoFile}
              onChange={(f) => pick(f, "video/", setVideoFile, "คลิป")}
              hint="ไฟล์วิดีโอ"
              disabled={saving}
            />
          </div>
        </section>
      )}

      <section className="rounded-[28px] border border-white/70 bg-white/55 p-5 shadow-glass backdrop-blur-2xl">
        <h2 className="mb-4 text-base font-semibold">{editing ? "ข้อมูลหลัก" : "2. สินค้าและแคปชั่น"}</h2>
        <div className="space-y-4">
          <Field label="สินค้าที่รีวิว (ไม่ใส่ก็ได้)">
            <ProductPicker products={products} value={productId} onChange={setProductId} disabled={saving} />
          </Field>
          <Field label="แคปชั่น + แฮชแท็ก" hint="พิมพ์รวมกันได้เลย แล้วกดคัดลอกครั้งเดียวไปวางตอนโพสต์">
            {captionTemplates.length > 0 && (
              <div className="mb-2">
                <Select
                  value=""
                  onChange={(e) => {
                    const t = templates.find((x) => x.id === e.target.value);
                    if (t) setCaption(caption.trim() ? `${caption.trim()}\n\n${t.body}` : t.body);
                  }}
                  disabled={saving}
                  aria-label="ใส่ข้อความจากเทมเพลต"
                >
                  <option value="">ใส่ข้อความจากเทมเพลตที่บันทึกไว้...</option>
                  {captionTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <Textarea
              rows={5}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={"พิมพ์แคปชั่นของคลิป\n#รีวิว #ของดีบอกต่อ"}
              disabled={saving}
            />
          </Field>
          {bannedHits.length > 0 && (
            <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <div>
                <p className="font-medium">พบคำที่เสี่ยงโดนแพลตฟอร์มจำกัดการเข้าถึง</p>
                <p className="mt-1">{bannedHits.join(", ")}</p>
              </div>
            </div>
          )}
        </div>
      </section>

      <details
        open={editing}
        className="group rounded-[28px] border border-white/70 bg-white/45 p-5 shadow-glass backdrop-blur-2xl"
      >
        <summary className="cursor-pointer list-none text-base font-semibold">
          ตัวเลือกเพิ่มเติม
          <span className="ml-2 text-sm font-normal text-muted">
            วันที่ลง แพลตฟอร์ม สถานะ ช็อต ฟุตเทจ (ไม่ต้องกรอกก็ได้)
          </span>
        </summary>
        <div className="mt-5 space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="วันและเวลาที่จะลง">
              <Input type="datetime-local" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} disabled={saving} />
            </Field>
            <Field label="สถานะ">
              <Select value={status} onChange={(e) => setStatus(e.target.value)} disabled={saving}>
                {CLIP_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="คำบรรยายสั้นๆ">
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="เช่น รีวิวหูฟังบลูทูธ" disabled={saving} />
            </Field>
          </div>
          <div>
            <span className="mb-1.5 block text-sm font-medium">แพลตฟอร์ม</span>
            <div className="flex flex-wrap gap-2">
              {PLATFORMS.map((name) => {
                const on = platforms.includes(name);
                return (
                  <button
                    type="button"
                    key={name}
                    disabled={saving}
                    onClick={() => togglePlatform(name)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition ${
                      on
                        ? "border-accent bg-accent-soft font-medium text-accent"
                        : "border-white/70 bg-white/50 text-muted hover:text-ink"
                    }`}
                  >
                    {on && <Check className="h-3.5 w-3.5" strokeWidth={2} />}
                    {name}
                  </button>
                );
              })}
            </div>
          </div>
          <ShotPicker
            shots={shots}
            usage={usage}
            selected={shotIds}
            hook={hookId}
            onChange={(s, h) => {
              setShotIds(s);
              setHookId(h);
            }}
            disabled={saving}
          />
          {productId && (
            <FootagePicker
              footages={footages.filter((f) => f.product_id === productId)}
              selected={footageIds}
              onChange={setFootageIds}
              disabled={saving}
            />
          )}
        </div>
      </details>

      {editing && (
        <p className="text-xs text-muted">เปลี่ยนหรือลบไฟล์ปกและคลิปได้ที่หน้ารายละเอียดคลิป</p>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex justify-end gap-3">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>
            ยกเลิก
          </Button>
        )}
        <Button type="submit" disabled={saving}>
          {saving ? progress || "กำลังบันทึก..." : editing ? "บันทึกการแก้ไข" : "บันทึกคลิป"}
        </Button>
      </div>
    </>
  );

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        {body}
      </form>
      {dialog}
    </>
  );
}
'@

# ---------- components/posts/DayModal.tsx ----------
Write-ProjectFile "components/posts/DayModal.tsx" @'
"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Clock, Plus, Trash2, X } from "lucide-react";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import CoverImage from "@/components/posts/CoverImage";
import StatusBadge from "@/components/posts/StatusBadge";
import type { Clip } from "@/lib/clips";
import { formatDate } from "@/lib/format";
import {
  DEFAULT_TODO_CATEGORIES,
  createTodo,
  setTodoDone,
  todoEnd,
  trashTodo,
  type Todo,
} from "@/lib/todos";

type Props = {
  dayKey: string; // YYYY-MM-DD
  dateLabel: string;
  clips: Clip[];
  todos: Todo[]; // To do ที่ครอบคลุมวันนี้
  allTodos: Todo[]; // ทั้งหมด (ไว้ดูหมวดหมู่ที่เคยสร้าง)
  onClose: () => void;
  onOpenClip: (id: string) => void;
  onTodosChanged: () => void;
};

const NEW_CAT = "__new__";

const CAT_COLORS = [
  "bg-indigo-100 text-indigo-700",
  "bg-pink-100 text-pink-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-700",
  "bg-sky-100 text-sky-700",
  "bg-violet-100 text-violet-700",
];
function catColor(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return CAT_COLORS[h % CAT_COLORS.length];
}

type Item =
  | { kind: "todo"; time: string; todo: Todo }
  | { kind: "clip"; time: string; clip: Clip };

const clipTime = (c: Clip) => (c.publish_at ? new Date(c.publish_at).toTimeString().slice(0, 5) : "");

// หน้าเต็มจอของวันที่เลือก: To do (มีหมวดหมู่ + เวลา) รวมกับคลิปที่ตั้งลงวันนี้ เรียงตามเวลา
export default function DayModal({ dayKey, dateLabel, clips, todos, allTodos, onClose, onOpenClip, onTodosChanged }: Props) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(DEFAULT_TODO_CATEGORIES[0]);
  const [addingCat, setAddingCat] = useState(false);
  const [newCat, setNewCat] = useState("");
  const [time, setTime] = useState("");
  const [untilOn, setUntilOn] = useState(false);
  const [until, setUntil] = useState(dayKey);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  const categories = useMemo(() => {
    const used = allTodos.map((t) => t.category).filter((c): c is string => Boolean(c));
    return Array.from(new Set([...DEFAULT_TODO_CATEGORIES, ...used]));
  }, [allTodos]);

  const items: Item[] = useMemo(() => {
    const list: Item[] = [
      ...todos.map((todo) => ({ kind: "todo" as const, time: todo.start_time ?? "", todo })),
      ...clips.map((clip) => ({ kind: "clip" as const, time: clipTime(clip), clip })),
    ];
    // ไม่มีเวลา (ทั้งวัน) อยู่บนสุด ที่เหลือเรียงตามเวลา
    return list.sort((a, b) => {
      if (!a.time && !b.time) return 0;
      if (!a.time) return -1;
      if (!b.time) return 1;
      return a.time.localeCompare(b.time);
    });
  }, [todos, clips]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    if (untilOn && until < dayKey) return setError("วันที่สิ้นสุดต้องไม่ก่อนวันนี้");
    setSaving(true);
    setError("");
    try {
      await createTodo({
        title: title.trim(),
        start_date: dayKey,
        end_date: untilOn ? until : null,
        start_time: time || null,
        category: category || null,
      });
      setTitle("");
      setTime("");
      setUntilOn(false);
      onTodosChanged();
    } catch {
      setError("บันทึกไม่สำเร็จ (ตรวจว่ารัน SQL ตาราง todos ของสเต็ป 30 และ 31 แล้ว)");
    } finally {
      setSaving(false);
    }
  }

  async function toggle(t: Todo) {
    try {
      await setTodoDone(t.id, !t.done);
      onTodosChanged();
    } catch {
      setError("อัปเดตไม่สำเร็จ");
    }
  }

  async function remove(t: Todo) {
    try {
      await trashTodo(t.id);
      onTodosChanged();
    } catch {
      setError("ลบไม่สำเร็จ");
    }
  }

  function confirmNewCat() {
    const name = newCat.trim();
    if (name) setCategory(name);
    setNewCat("");
    setAddingCat(false);
  }

  const catOptions = category && !categories.includes(category) ? [...categories, category] : categories;
  const field =
    "w-full rounded-2xl border border-white/70 bg-white/70 px-4 py-3 text-sm outline-none placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent/10";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={dateLabel}
      className="fixed inset-0 z-50 flex flex-col bg-gradient-to-br from-[#e6e1ff] via-[#e4eeff] to-[#e3fbf1]"
    >
      <div className="flex items-start justify-between gap-4 border-b border-white/70 bg-white/50 px-5 py-4 backdrop-blur-2xl md:px-8">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight">{dateLabel}</h2>
          <p className="mt-0.5 text-sm text-muted">
            To do {todos.length} · คลิปที่ตั้งลง {clips.length}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิด"
          className="shrink-0 rounded-full bg-white/70 p-2.5 text-muted transition hover:bg-white hover:text-ink"
        >
          <X className="h-5 w-5" strokeWidth={1.75} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-6 px-5 py-6 md:px-8">
          {/* เพิ่ม To do */}
          <form onSubmit={add} className="space-y-3 rounded-[28px] border border-white/70 bg-white/60 p-4 shadow-glass backdrop-blur-2xl md:p-5">
            <h3 className="text-sm font-semibold">เพิ่มสิ่งที่ต้องทำ</h3>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น ประชุมทีม / ถ่ายคลิปแผ่นปูโต๊ะ"
              disabled={saving}
              className={field}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <span className="mb-1 block text-xs text-muted">หมวดหมู่</span>
                {addingCat ? (
                  <div className="flex gap-2">
                    <input
                      autoFocus
                      value={newCat}
                      onChange={(e) => setNewCat(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          confirmNewCat();
                        }
                      }}
                      placeholder="ชื่อหมวดหมู่ใหม่"
                      className={field}
                    />
                    <button
                      type="button"
                      onClick={confirmNewCat}
                      aria-label="ใช้หมวดนี้"
                      className="shrink-0 rounded-2xl bg-accent px-3.5 text-white"
                    >
                      <Check className="h-4 w-4" strokeWidth={2} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingCat(false);
                        setNewCat("");
                      }}
                      aria-label="ยกเลิก"
                      className="shrink-0 rounded-2xl border border-white/70 bg-white/70 px-3.5 text-muted"
                    >
                      <X className="h-4 w-4" strokeWidth={2} />
                    </button>
                  </div>
                ) : (
                  <Select
                    value={category}
                    onChange={(e) => {
                      if (e.target.value === NEW_CAT) setAddingCat(true);
                      else setCategory(e.target.value);
                    }}
                  >
                    {catOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value={NEW_CAT}>+ สร้างหมวดหมู่ใหม่</option>
                  </Select>
                )}
              </div>
              <div>
                <span className="mb-1 block text-xs text-muted">เวลา (ไม่ใส่ก็ได้)</span>
                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={field} />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" checked={untilOn} onChange={(e) => setUntilOn(e.target.checked)} className="h-4 w-4 accent-[#4a6cf0]" />
                ทำต่อเนื่องถึงวันที่
              </label>
              {untilOn && (
                <input
                  type="date"
                  value={until}
                  min={dayKey}
                  onChange={(e) => setUntil(e.target.value)}
                  className="rounded-xl border border-white/70 bg-white/70 px-3 py-2 text-sm outline-none"
                />
              )}
              <span className="flex-1" />
              <Button type="submit" disabled={saving || !title.trim()}>
                <Plus className="h-4 w-4" strokeWidth={2} />
                เพิ่ม
              </Button>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
          </form>

          {/* รายการของวัน */}
          <section>
            <h3 className="mb-3 text-sm font-semibold text-muted">ตารางของวันนี้</h3>
            {items.length === 0 ? (
              <p className="rounded-3xl bg-white/50 px-4 py-10 text-center text-sm text-muted">
                วันนี้ยังว่าง จดสิ่งที่ต้องทำด้านบนได้เลย
              </p>
            ) : (
              <ul className="space-y-2.5">
                {items.map((it) =>
                  it.kind === "todo" ? (
                    <li
                      key={`t-${it.todo.id}`}
                      className="flex items-center gap-3 rounded-3xl border border-white/70 bg-white/60 px-4 py-3 shadow-glass backdrop-blur-2xl"
                    >
                      <button
                        type="button"
                        onClick={() => toggle(it.todo)}
                        aria-label={it.todo.done ? "ยังไม่เสร็จ" : "เสร็จแล้ว"}
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                          it.todo.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-zinc-300 bg-white"
                        }`}
                      >
                        {it.todo.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </button>
                      <span className="w-14 shrink-0 text-xs text-muted">
                        {it.time ? (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" strokeWidth={1.75} />
                            {it.time}
                          </span>
                        ) : (
                          "ทั้งวัน"
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm ${it.todo.done ? "text-muted line-through" : "font-medium"}`}>
                          {it.todo.title}
                        </span>
                        {todoEnd(it.todo) !== it.todo.start_date && (
                          <span className="block text-xs text-muted">
                            {formatDate(it.todo.start_date)} ถึง {formatDate(todoEnd(it.todo))}
                          </span>
                        )}
                      </span>
                      {it.todo.category && (
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${catColor(it.todo.category)}`}>
                          {it.todo.category}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => remove(it.todo)}
                        aria-label="ลบ"
                        className="shrink-0 rounded-full p-1.5 text-muted transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </li>
                  ) : (
                    <li key={`c-${it.clip.id}`}>
                      <button
                        type="button"
                        onClick={() => onOpenClip(it.clip.id)}
                        className="flex w-full items-center gap-3 rounded-3xl border border-white/70 bg-white/60 px-4 py-3 text-left shadow-glass backdrop-blur-2xl transition hover:bg-white/80"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[10px] font-semibold text-accent">
                          คลิป
                        </span>
                        <span className="w-14 shrink-0 text-xs text-muted">
                          {it.time ? (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" strokeWidth={1.75} />
                              {it.time}
                            </span>
                          ) : (
                            "ทั้งวัน"
                          )}
                        </span>
                        <CoverImage coverId={it.clip.cover_drive_id} alt={it.clip.title} width={120} className="h-14 w-10 shrink-0 rounded-xl" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{it.clip.title}</span>
                          <span className="block truncate text-xs text-muted">
                            {it.clip.platforms.length > 0 ? it.clip.platforms.join(", ") : "ลงคลิป"}
                          </span>
                        </span>
                        <StatusBadge status={it.clip.status} />
                      </button>
                    </li>
                  )
                )}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
'@

# ---------- components/products/ProductForm.tsx ----------
Write-ProjectFile "components/products/ProductForm.tsx" @'
"use client";

import { useRef, useState } from "react";
import { clearDraft, useDraft } from "@/lib/draft";
import { ImageDown, Upload, Wrench } from "lucide-react";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import OptionSelect from "@/components/ui/OptionSelect";
import Frame from "@/components/ui/Frame";
import PullPicker from "@/components/products/PullPicker";
import Select from "@/components/ui/Select";
import { useConfirm } from "@/components/ui/useConfirm";
import { PLATFORMS } from "@/config/settings";
import ProductThumb from "@/components/products/ProductThumb";
import { resizeImageToDataUrl } from "@/lib/image";
import { fetchProductPreview } from "@/lib/productPreview";
import { fetchEquipment, formatBaht, updateEquipment, type EquipmentItem } from "@/lib/equipment";
import { savePhotoToDrive } from "@/lib/productImage";
import {
  createProduct,
  updateProduct,
  type Product,
} from "@/lib/products";

type Props = {
  product?: Product;
  onDone: (createdId?: string) => void;
  onCancel: () => void;
  page?: boolean; // true = แสดงเต็มหน้า
};

export default function ProductForm({ product, onDone, onCancel: cancelProp, page }: Props) {
  const dk = product ? null : "product-new"; // เก็บฉบับร่างเฉพาะตอนเพิ่มใหม่
  const onCancel = () => {
    clearDraft(dk);
    cancelProp();
  };
  const { confirm, dialog } = useConfirm();
  const [name, setName] = useDraft(dk, "name", product?.name ?? "");
  const [brand, setBrand] = useDraft(dk, "brand", product?.brand ?? "");
  const [platform, setPlatform] = useDraft(dk, "platform", product?.platform ?? PLATFORMS[0]);
  const [sampleCost, setSampleCost] = useDraft(dk, "sampleCost", 
    product ? String(product.sample_cost) : ""
  );
  const [url, setUrl] = useDraft(dk, "url", product?.product_url ?? "");
  const [image, setImage] = useDraft(dk, "image", product?.image_url ?? "");
  const [fetching, setFetching] = useState(false);
  const [imageNote, setImageNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [pickList, setPickList] = useState<EquipmentItem[] | null>(null); // รายการอุปกรณ์ให้เลือกดึง
  const [pulled, setPulled] = useState<EquipmentItem | null>(null);

  async function openEquipPicker() {
    try {
      const all = await fetchEquipment();
      setPickList(all.filter((x) => !x.product_id));
    } catch {
      setError("โหลดรายการอุปกรณ์ไม่สำเร็จ");
    }
  }

  function pullEquip(id: string) {
    const eq = pickList?.find((x) => x.id === id);
    if (!eq) return;
    setName(eq.name);
    setUrl(eq.product_url ?? "");
    setImage(eq.image_url ?? "");
    setSampleCost("0"); // ราคานับเป็นเงินลงทุนอุปกรณ์แล้ว กันนับซ้ำ
    setPulled(eq);
    setPickList(null);
  }

  async function pullFromLink() {
    const link = url.trim();
    if (!link) return setImageNote("วางลิงก์สินค้าในช่องก่อน");
    setFetching(true);
    setImageNote("");
    const result = await fetchProductPreview(link);
    setFetching(false);
    if (result.image) {
      setImage(result.image);
      if (!name.trim() && result.title) setName(result.title);
      setImageNote("ดึงภาพสินค้าแล้ว");
    } else {
      setImageNote(result.error ?? "ดึงภาพไม่สำเร็จ");
    }
  }

  async function pickFile(file: File) {
    try {
      setImage(await resizeImageToDataUrl(file));
      setImageNote("ใช้รูปที่เลือกแล้ว");
    } catch (err) {
      setImageNote(err instanceof Error ? err.message : "เปิดรูปไม่สำเร็จ");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("กรุณาใส่ชื่อสินค้า");
    if (Number(sampleCost) < 0) return setError("ต้นทุนต้องไม่ติดลบ");

    if (product) {
      const ok = await confirm({
        title: "บันทึกการแก้ไข?",
        message: `ข้อมูลของ ${product.name} จะถูกเปลี่ยนตามที่คุณแก้ไข`,
        confirmLabel: "บันทึก",
      });
      if (!ok) return;
    }

    setSaving(true);
    setError("");
    const payload = {
      name: name.trim(),
      brand: brand || null,
      platform: platform || null,
      // ราคาและ % ค่าคอมไม่ต้องกรอกแล้ว (ค่าคอมจริงมาจากไฟล์ยอดขาย) เก็บค่าเดิมไว้ถ้ามี
      price: product?.price ?? 0,
      commission_rate: product?.commission_rate ?? 0,
      sample_cost: Number(sampleCost) || 0,
      product_url: url.trim() || null,
      image_url: image || null,
    };
    try {
      if (product) {
        await updateProduct(product.id, payload);
        // ถ้าสินค้านี้ผูกกับอุปกรณ์ ให้ชื่อ ลิงก์ รูป เปลี่ยนตามกัน
        try {
          const eq = (await fetchEquipment()).find((x) => x.product_id === product.id);
          if (eq) {
            await updateEquipment(eq.id, {
              name: payload.name,
              category: eq.category,
              price: eq.price,
              purchase_channel: eq.purchase_channel,
              purchase_date: eq.purchase_date,
              note: eq.note,
              product_url: payload.product_url,
              image_url: payload.image_url,
              product_id: eq.product_id,
            });
          }
        } catch {
          // ซิงก์ไม่สำเร็จก็ไม่เป็นไร ข้อมูลสินค้าบันทึกแล้ว
        }
        if (payload.image_url && payload.image_url !== product.image_url) savePhotoToDrive(payload.name, payload.image_url);
        onDone();
      } else {
        const id = await createProduct(payload);
        // ดึงมาจากอุปกรณ์ -> ผูกกับอุปกรณ์ชิ้นนั้นให้เลย
        if (pulled) {
          try {
            await updateEquipment(pulled.id, {
              name: pulled.name,
              category: pulled.category,
              price: pulled.price,
              purchase_channel: pulled.purchase_channel,
              purchase_date: pulled.purchase_date,
              note: pulled.note,
              product_url: pulled.product_url,
              image_url: pulled.image_url,
              product_id: id,
            });
          } catch {
            // ผูกไม่สำเร็จก็ไม่เป็นไร สินค้าบันทึกแล้ว
          }
        }
        if (payload.image_url) savePhotoToDrive(payload.name, payload.image_url);
        clearDraft(dk);
        onDone(id);
      }
    } catch (err) {
      const message = (err as { message?: string })?.message;
      setError(message ? `บันทึกไม่สำเร็จ: ${message}` : "บันทึกไม่สำเร็จ");
      setSaving(false);
    }
  }

  return (
    <>
      <Frame page={page} title={product ? "แก้ไขสินค้า" : "เพิ่มสินค้ารีวิว"} onClose={onCancel}>
        <form onSubmit={handleSubmit} className="space-y-5">
          {!product && (
            <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-white/70 bg-white/50 p-3">
              <Button type="button" variant="secondary" onClick={openEquipPicker} disabled={saving}>
                <Wrench className="h-4 w-4" strokeWidth={1.75} />
                ดึงจากอุปกรณ์
              </Button>
              <p className="min-w-0 flex-1 text-xs text-muted">
                {pulled
                  ? `ดึงจาก ${pulled.name} (${formatBaht(pulled.price)}) แล้ว ผูกกันให้อัตโนมัติ ราคานับเป็นเงินลงทุนอุปกรณ์ ไม่นับซ้ำ`
                  : "สินค้าที่เป็นอุปกรณ์ด้วย เลือกจากรายการอุปกรณ์ได้เลย ไม่ต้องกรอกใหม่"}
              </p>
            </div>
          )}

          <Field label="ชื่อสินค้า">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น แผ่นปูโต๊ะหนัง PU"
              disabled={saving}
            />
          </Field>

          <Field label="ลิงก์สินค้า" hint="วางลิงก์แล้วระบบจะดึงรูปสินค้ามาให้เอง (ไม่ใส่ก็ได้)">
            <Input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onBlur={() => {
                if (!image && url.trim() && !fetching) pullFromLink();
              }}
              placeholder="https://..."
              disabled={saving}
            />
          </Field>

          <div className="flex items-center gap-4 rounded-3xl border border-white/70 bg-white/50 p-3">
            <ProductThumb src={image} alt={name || "สินค้า"} className="h-16 w-16 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted">
                {fetching ? "กำลังดึงรูปจากลิงก์..." : imageNote || (image ? "มีรูปสินค้าแล้ว" : "ยังไม่มีรูปสินค้า")}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" variant="secondary" onClick={pullFromLink} disabled={fetching || saving}>
                  <ImageDown className="h-4 w-4" strokeWidth={1.75} />
                  ดึงรูป
                </Button>
                <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} disabled={saving}>
                  <Upload className="h-4 w-4" strokeWidth={1.75} />
                  เลือกรูปเอง
                </Button>
                {image && (
                  <Button type="button" variant="secondary" onClick={() => { setImage(""); setImageNote(""); }}>
                    ลบรูป
                  </Button>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  e.target.value = "";
                  if (picked) pickFile(picked);
                }}
              />
            </div>
          </div>

          <Field
            label="ซื้อสินค้ามารีวิวราคากี่บาท"
            hint="ถ้าได้สินค้ามาฟรีใส่ 0 หรือเว้นว่าง ระบบนำไปหักในกำไร/ขาดทุน ส่วนค่าคอมและยอดขายมาจากไฟล์ยอดขายเอง"
          >
            <Input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={sampleCost}
              onChange={(e) => setSampleCost(e.target.value)}
              placeholder="0"
              disabled={saving}
            />
          </Field>

          <details className="rounded-3xl border border-white/70 bg-white/40 p-4">
            <summary className="cursor-pointer list-none text-sm font-medium">
              ตัวเลือกเพิ่มเติม
              <span className="ml-2 font-normal text-muted">แบรนด์ แพลตฟอร์ม</span>
            </summary>
            <div className="mt-4 grid gap-5 md:grid-cols-2">
              <Field label="แบรนด์">
                <OptionSelect
                  kind="brand"
                  value={brand}
                  onChange={setBrand}
                  placeholder="เลือกแบรนด์"
                  addLabel="เพิ่มแบรนด์ใหม่"
                  disabled={saving}
                />
              </Field>
              <Field label="แพลตฟอร์มที่ขาย">
                <Select value={platform} onChange={(e) => setPlatform(e.target.value)} disabled={saving}>
                  <option value="">เลือกแพลตฟอร์ม</option>
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </details>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={onCancel}
              disabled={saving}
            >
              ยกเลิก
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "กำลังบันทึก..." : product ? "บันทึกการแก้ไข" : "บันทึก"}
            </Button>
          </div>
        </form>
      </Frame>
      {pickList && (
        <PullPicker
          title="เลือกอุปกรณ์"
          description="แสดงเฉพาะอุปกรณ์ที่ยังไม่ผูกกับสินค้า"
          items={pickList.map((x) => ({ id: x.id, name: x.name, image: x.image_url, sub: `${x.category} · ${formatBaht(x.price)}` }))}
          emptyText="ไม่มีอุปกรณ์ที่ยังไม่ผูกกับสินค้า"
          onPick={pullEquip}
          onClose={() => setPickList(null)}
        />
      )}
      {dialog}
    </>
  );
}
'@

# ---------- components/products/ProductNewView.tsx ----------
Write-ProjectFile "components/products/ProductNewView.tsx" @'
"use client";

import { useRouter } from "next/navigation";
import ProductForm from "@/components/products/ProductForm";

// หน้าเพิ่มสินค้าแบบเต็มหน้า: บันทึกแล้วไปที่หน้าสินค้านั้นเพื่อเพิ่มฟุตเทจ/คลิปต่อได้ทันที
export default function ProductNewView() {
  const router = useRouter();
  return (
    <ProductForm
      page
      onDone={(id) => router.push(id ? `/products/view?id=${id}` : "/products")}
      onCancel={() => router.push("/products")}
    />
  );
}
'@

# ---------- components/products/ProductPicker.tsx ----------
Write-ProjectFile "components/products/ProductPicker.tsx" @'
"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import ProductThumb from "@/components/products/ProductThumb";
import PullPicker from "@/components/products/PullPicker";
import { formatBaht } from "@/lib/equipment";
import type { Product } from "@/lib/products";

type Props = {
  products: Product[];
  value: string; // id สินค้า ("" = ไม่ระบุ)
  onChange: (id: string) => void;
  disabled?: boolean;
};

// เลือกสินค้าแบบมีรูปโชว์ (กันสับสนเวลามีสินค้าชื่อเดียวกันแต่หน้าตาไม่เหมือนกัน)
export default function ProductPicker({ products, value, onChange, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const current = products.find((p) => p.id === value);

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-2xl border border-white/70 bg-white/70 p-2.5 text-left transition hover:bg-white disabled:opacity-60"
      >
        {current ? (
          <ProductThumb src={current.image_url} alt={current.name} className="h-12 w-12 shrink-0" />
        ) : (
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-xs text-muted">ไม่ระบุ</span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{current ? current.name : "ไม่ระบุสินค้า"}</span>
          <span className="block truncate text-xs text-muted">
            {current ? `${current.platform ?? ""}${current.platform ? " · " : ""}ซื้อมารีวิว ${formatBaht(current.sample_cost)}` : "กดเพื่อเลือกสินค้า"}
          </span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
      </button>

      {open && (
        <PullPicker
          title="เลือกสินค้า"
          description="ดูรูปประกอบการเลือก กันสับสนสินค้าชื่อซ้ำกัน"
          items={[
            { id: "", name: "ไม่ระบุสินค้า", image: null },
            ...products.map((p) => ({
              id: p.id,
              name: p.name,
              image: p.image_url,
              sub: `${p.platform ?? "-"} · ซื้อมารีวิว ${formatBaht(p.sample_cost)}${p.id === value ? " · เลือกอยู่" : ""}`,
            })),
          ]}
          emptyText="ยังไม่มีสินค้า"
          onPick={(id) => {
            onChange(id);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
'@

# ---------- components/products/ProductsWorkspace.tsx ----------
Write-ProjectFile "components/products/ProductsWorkspace.tsx" @'
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { hasDraft } from "@/lib/draft";
import { Camera, ChevronRight, Film, Plus, ShoppingBag } from "lucide-react";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import ProductThumb from "@/components/products/ProductThumb";
import { fetchAds, type Ad } from "@/lib/ads";
import { fetchClips, type Clip } from "@/lib/clips";
import { fetchFootages, type Footage } from "@/lib/footage";
import { fetchEquipment, formatBaht, type EquipmentItem } from "@/lib/equipment";
import { productStat, type ProductStat } from "@/lib/profit";
import { fetchProducts, type Product } from "@/lib/products";
import { fetchSales, type Sale } from "@/lib/sales";

type Row = { product: Product; stat: ProductStat };

function Stat({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] text-muted">{label}</p>
      <p
        className={`mt-0.5 truncate text-lg font-semibold tracking-tight ${
          tone === "good" ? "text-emerald-600" : tone === "bad" ? "text-red-600" : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}

export default function ProductsWorkspace() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [ads, setAds] = useState<Ad[]>([]);
  const [footages, setFootages] = useState<Footage[]>([]);
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    // มีข้อมูลที่กรอกค้างไว้ -> เปิดฟอร์มเดิมกลับมา
    if (hasDraft("product-new")) router.push("/products/new");
    // กลับมาจากหน้าเพิ่มคลิป/ฟุตเทจ: แสดงข้อความแจ้ง และเปิดสินค้านั้นต่อ
    try {
      const saved = sessionStorage.getItem("clip-notice");
      if (saved) {
        setNotice(saved);
        sessionStorage.removeItem("clip-notice");
      }
      const open = new URLSearchParams(window.location.search).get("open");
      if (open) router.replace(`/products/view?id=${encodeURIComponent(open)}`);
    } catch {
      // ไม่เป็นไร
    }
  }, [router]);

  const load = useCallback(async () => {
    try {
      const [p, c, s, a, f, eq] = await Promise.all([
        fetchProducts(),
        fetchClips(),
        fetchSales(),
        fetchAds(),
        fetchFootages().catch(() => [] as Footage[]),
        fetchEquipment().catch(() => [] as EquipmentItem[]),
      ]);
      setProducts(p);
      setClips(c);
      setSales(s);
      setAds(a);
      setFootages(f);
      setEquipment(eq);
      setError("");
    } catch {
      setError("โหลดข้อมูลไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const onChanged = () => load(); // อัปโหลดเบื้องหลังเสร็จ -> รีเฟรช
    window.addEventListener("uploads-changed", onChanged);
    return () => window.removeEventListener("uploads-changed", onChanged);
  }, [load]);

  const rows: Row[] = useMemo(
    () =>
      products
        .map((product) => ({ product, stat: productStat(product, clips, sales, ads) }))
        .sort((a, b) => b.stat.profit - a.stat.profit),
    [products, clips, sales, ads]
  );

  const totals = useMemo(() => {
    const commission = rows.reduce((s, r) => s + r.stat.commission, 0);
    const cost = rows.reduce((s, r) => s + r.stat.sampleCost + r.stat.adCost, 0);
    const value = products.reduce((s, p) => s + (p.sample_cost ?? 0), 0);
    return { profit: commission - cost, value };
  }, [rows, products]);


  if (loading) return <p className="text-sm text-muted">กำลังโหลด...</p>;

  const good = totals.profit >= 0;

  return (
    <div className="space-y-4">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-sm text-emerald-800">{notice}</p>
      )}

      {products.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="ยังไม่มีสินค้ารีวิว"
          description="บันทึกสินค้าที่รีวิว วางลิงก์แล้วระบบดึงภาพให้ แล้วเพิ่มฟุตเทจและคลิปได้จากสินค้านั้นเลย"
          action={
            <Button href="/products/new">
              <Plus className="h-4 w-4" strokeWidth={2} />
              เพิ่มสินค้าชิ้นแรก
            </Button>
          }
        />
      ) : (
        <>
          {/* แดชบอร์ดเล็ก กดเพื่อดูรายละเอียดอีกหน้า */}
          <Link
            href="/products/summary"
            className="block rounded-[28px] border border-white/70 bg-white/55 p-4 shadow-glass backdrop-blur-2xl transition active:scale-[0.99]"
          >
            <div className="flex items-center justify-between text-xs text-muted">
              <span>ภาพรวมสินค้า</span>
              <span className="inline-flex items-center gap-0.5 text-accent">
                ดูรายละเอียด
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3">
              <Stat label="สินค้าทั้งหมด" value={`${products.length} ชิ้น`} />
              <Stat label="มูลค่าที่ซื้อมา" value={formatBaht(totals.value)} />
              <Stat
                label={good ? "กำไรรวม" : "ขาดทุนรวม"}
                value={`${good ? "+" : "-"}${formatBaht(Math.abs(totals.profit))}`}
                tone={good ? "good" : "bad"}
              />
            </div>
          </Link>

          <div className="flex items-center justify-between gap-3 pt-1">
            <h2 className="text-base font-semibold">รายการสินค้า</h2>
            <Button href="/products/new">
              <Plus className="h-4 w-4" strokeWidth={2} />
              เพิ่มสินค้า
            </Button>
          </div>

          <ul className="divide-y divide-white/60 overflow-hidden rounded-[28px] border border-white/70 bg-white/50 shadow-glass backdrop-blur-2xl">
            {rows.map(({ product, stat }) => {
              const isEquip = equipment.some((e) => e.product_id === product.id);
              const fCount = footages.filter((f) => f.product_id === product.id).length;
              return (
                <li key={product.id}>
                  <button
                    type="button"
                    onClick={() => router.push(`/products/view?id=${product.id}`)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-white/60 active:bg-white/80"
                  >
                    <ProductThumb src={product.image_url} alt={product.name} className="h-14 w-14 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{product.name}</span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                        <Film className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                        ฟุตเทจ {fCount} · คลิป {stat.clips}
                      </span>
                      {isEquip && (
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent">
                          <Camera className="h-3 w-3" strokeWidth={1.75} />
                          ใช้เป็นอุปกรณ์ด้วย
                        </span>
                      )}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

    </div>
  );
}
'@

# ---------- components/products/PullPicker.tsx ----------
Write-ProjectFile "components/products/PullPicker.tsx" @'
"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import Modal from "@/components/ui/Modal";
import ProductThumb from "@/components/products/ProductThumb";

export type PullItem = {
  id: string;
  name: string;
  image: string | null;
  sub?: string;
};

type Props = {
  title: string;
  description?: string;
  items: PullItem[];
  emptyText: string;
  onPick: (id: string) => void;
  onClose: () => void;
};

// หน้าต่างเลือกรายการ (มีรูป ชื่อ และรายละเอียดย่อย) ใช้เลือกอุปกรณ์/สินค้าที่จะดึงมาใช้
export default function PullPicker({ title, description, items, emptyText, onPick, onClose }: Props) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? items.filter((i) => i.name.toLowerCase().includes(s)) : items;
  }, [items, q]);

  return (
    <Modal title={title} description={description} onClose={onClose}>
      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{emptyText}</p>
      ) : (
        <div className="space-y-3">
          {items.length > 6 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" strokeWidth={1.75} />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="ค้นหาชื่อ"
                className="w-full rounded-2xl border border-white/70 bg-white/70 py-2.5 pl-11 pr-4 text-sm outline-none focus:border-accent focus:ring-4 focus:ring-accent/10"
              />
            </div>
          )}
          <ul className="space-y-2">
            {shown.map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={() => onPick(i.id)}
                  className="flex w-full items-center gap-3 rounded-3xl border border-white/70 bg-white/60 p-2.5 text-left transition hover:bg-white/85 active:scale-[0.99]"
                >
                  <ProductThumb src={i.image} alt={i.name} className="h-14 w-14 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{i.name}</span>
                    {i.sub && <span className="block truncate text-xs text-muted">{i.sub}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}
'@

# ---------- lib/driveUpload.ts ----------
Write-ProjectFile "lib/driveUpload.ts" @'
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
'@

# ---------- lib/productImage.ts ----------
Write-ProjectFile "lib/productImage.ts" @'
import { supabase } from "@/lib/supabase";

// เก็บสำเนารูปสินค้าไว้ใน Google Drive (โฟลเดอร์ รูปสินค้า) ทำเบื้องหลัง ไม่สำเร็จก็ไม่กระทบการบันทึกสินค้า
export async function savePhotoToDrive(name: string, image: string): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    await fetch("/api/drive/product-image", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ name, image }),
    });
  } catch {
    // ข้ามไป
  }
}
'@

# ---------- lib/todos.ts ----------
Write-ProjectFile "lib/todos.ts" @'
import { supabase } from "@/lib/supabase";

// To do ในปฏิทิน: ทำวันเดียว (start_date) หรือทำต่อเนื่องถึงวันที่ end_date
export type Todo = {
  id: string;
  title: string;
  start_date: string; // YYYY-MM-DD
  end_date: string | null;
  start_time: string | null; // HH:mm (ไม่ใส่ก็ได้)
  category: string | null; // เช่น ประชุม ถ่ายคลิป
  done: boolean;
  created_at: string;
};

// หมวดหมู่ตั้งต้น (สร้างหมวดใหม่ได้เอง หมวดที่เคยใช้จะขึ้นในรายการให้เลือก)
export const DEFAULT_TODO_CATEGORIES = ["ประชุม", "ถ่ายคลิป", "ตัดต่อ", "ลงคลิป", "อื่นๆ"];

export async function fetchTodos(): Promise<Todo[]> {
  const { data, error } = await supabase
    .from("todos")
    .select("*")
    .is("deleted_at", null)
    .order("start_date", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Todo[];
}

export type NewTodo = {
  title: string;
  start_date: string;
  end_date: string | null;
  start_time: string | null;
  category: string | null;
};

export async function createTodo(t: NewTodo): Promise<void> {
  const { error } = await supabase.from("todos").insert({ ...t, done: false });
  if (error) throw error;
}

export async function setTodoDone(id: string, done: boolean): Promise<void> {
  const { error } = await supabase.from("todos").update({ done }).eq("id", id);
  if (error) throw error;
}

export async function trashTodo(id: string): Promise<void> {
  const { error } = await supabase
    .from("todos")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

// To do นี้ครอบคลุมวันที่ dayKey (YYYY-MM-DD) หรือไม่
export function todoCoversDay(t: Todo, dayKey: string): boolean {
  const end = t.end_date && t.end_date >= t.start_date ? t.end_date : t.start_date;
  return t.start_date <= dayKey && dayKey <= end;
}

export function todoEnd(t: Todo): string {
  return t.end_date && t.end_date >= t.start_date ? t.end_date : t.start_date;
}
'@

Write-Host ""
Write-Host "DONE. Step 31 files are in place. Now run step31.sql in Supabase SQL Editor." -ForegroundColor Green
