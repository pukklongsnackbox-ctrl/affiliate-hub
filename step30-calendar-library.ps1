# Affiliate Hub - Step 30: calendar with to-do, clip library, new dashboard, equipment-product sync
# Run this inside the affiliate-hub folder (same level as package.json)

$ErrorActionPreference = "Stop"

if (-not (Test-Path "package.json")) {
  Write-Host "ERROR: package.json not found. Run this script inside the affiliate-hub folder." -ForegroundColor Red
  exit 1
}
if (-not ((Test-Path "components/products/ProductView.tsx") -and (Test-Path "components/ui/Frame.tsx"))) {
  Write-Host "ERROR: Step 29 not found. Run step29 first." -ForegroundColor Red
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
          text: `วันนี้: ${t.title}`,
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
import { ImageDown, Upload } from "lucide-react";
import { clearDraft, useDraft } from "@/lib/draft";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Frame from "@/components/ui/Frame";
import Input from "@/components/ui/Input";
import OptionSelect from "@/components/ui/OptionSelect";
import Textarea from "@/components/ui/Textarea";
import { useConfirm } from "@/components/ui/useConfirm";
import ProductThumb from "@/components/products/ProductThumb";
import { createEquipment, updateEquipment, type EquipmentItem } from "@/lib/equipment";
import { resizeImageToDataUrl } from "@/lib/image";
import { fetchProductPreview } from "@/lib/productPreview";
import { createProduct, fetchProducts, updateProduct } from "@/lib/products";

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
      let productId = item?.product_id ?? null;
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

# ---------- components/posts/DayModal.tsx ----------
Write-ProjectFile "components/posts/DayModal.tsx" @'
"use client";

import { useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import CoverImage from "@/components/posts/CoverImage";
import StatusBadge from "@/components/posts/StatusBadge";
import type { Clip } from "@/lib/clips";
import { formatDate, formatDateTime } from "@/lib/format";
import { createTodo, setTodoDone, todoEnd, trashTodo, type Todo } from "@/lib/todos";

type Props = {
  dayKey: string; // YYYY-MM-DD
  dateLabel: string;
  clips: Clip[];
  todos: Todo[]; // To do ที่ครอบคลุมวันนี้
  onClose: () => void;
  onOpenClip: (id: string) => void;
  onTodosChanged: () => void;
};

// ป๊อปอัพของวันที่เลือกในปฏิทิน: To do ของวันนี้ + คลิปที่ตั้งลงวันนี้
export default function DayModal({ dayKey, dateLabel, clips, todos, onClose, onOpenClip, onTodosChanged }: Props) {
  const [title, setTitle] = useState("");
  const [untilOn, setUntilOn] = useState(false);
  const [until, setUntil] = useState(dayKey);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    if (untilOn && until < dayKey) return setError("วันที่สิ้นสุดต้องไม่ก่อนวันนี้");
    setSaving(true);
    setError("");
    try {
      await createTodo(title.trim(), dayKey, untilOn ? until : null);
      setTitle("");
      setUntilOn(false);
      onTodosChanged();
    } catch {
      setError("บันทึกไม่สำเร็จ (ตรวจว่ารัน SQL ตาราง todos แล้ว)");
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

  const toPost = clips.filter((c) => c.status !== "ลงแล้ว");
  const posted = clips.filter((c) => c.status === "ลงแล้ว");

  const group = (heading: string, list: Clip[]) =>
    list.length === 0 ? null : (
      <section>
        <h3 className="mb-3 text-sm font-semibold text-muted">
          {heading} ({list.length})
        </h3>
        <ul className="grid gap-3 sm:grid-cols-2">
          {list.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onOpenClip(c.id)}
                className="flex w-full gap-3 rounded-3xl border border-white/70 bg-white/55 p-3 text-left transition hover:bg-white/80"
              >
                <CoverImage coverId={c.cover_drive_id} alt={c.title} width={300} className="aspect-[9/16] w-20 shrink-0 rounded-2xl" />
                <span className="min-w-0 flex-1 py-1">
                  <span className="block truncate text-sm font-semibold">{c.title}</span>
                  {c.description && <span className="block truncate text-xs text-muted">{c.description}</span>}
                  <span className="mt-2 inline-block">
                    <StatusBadge status={c.status} />
                  </span>
                  <span className="mt-2 block text-xs text-muted">
                    {c.publish_at ? formatDateTime(c.publish_at) : "ยังไม่กำหนดเวลาลง"}
                  </span>
                  {c.platforms.length > 0 && <span className="mt-1 block text-xs text-muted">{c.platforms.join(", ")}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <Modal title={dateLabel} description="จด To do ของวันนี้ และดูคลิปที่ตั้งลง" onClose={onClose} wide>
      <div className="space-y-6">
        <section>
          <h3 className="mb-3 text-sm font-semibold text-muted">To do ({todos.length})</h3>
          {todos.length > 0 && (
            <ul className="mb-3 space-y-2">
              {todos.map((t) => (
                <li key={t.id} className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/55 px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggle(t)}
                    aria-label={t.done ? "ยังไม่เสร็จ" : "เสร็จแล้ว"}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                      t.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-zinc-300 bg-white"
                    }`}
                  >
                    {t.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                  </button>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm ${t.done ? "text-muted line-through" : "font-medium"}`}>{t.title}</span>
                    {todoEnd(t) !== t.start_date && (
                      <span className="block text-xs text-muted">
                        {formatDate(t.start_date)} ถึง {formatDate(todoEnd(t))}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => remove(t)}
                    aria-label="ลบ"
                    className="rounded-full p-1.5 text-muted transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={add} className="space-y-3 rounded-3xl border border-white/70 bg-white/40 p-3">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="วันนี้ต้องทำอะไร เช่น ถ่ายคลิปแผ่นปูโต๊ะ"
              disabled={saving}
              className="w-full rounded-2xl border border-white/70 bg-white/70 px-4 py-3 text-sm outline-none placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent/10"
            />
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
                เพิ่ม To do
              </Button>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
          </form>
        </section>

        {clips.length === 0 ? (
          <p className="rounded-2xl bg-white/40 px-4 py-4 text-center text-sm text-muted">ไม่มีคลิปที่ตั้งลงในวันนี้</p>
        ) : (
          <>
            {group("ต้องลง / ยังไม่ลง", toPost)}
            {group("ลงแล้ว", posted)}
          </>
        )}
      </div>
    </Modal>
  );
}
'@

# ---------- components/products/ProductForm.tsx ----------
Write-ProjectFile "components/products/ProductForm.tsx" @'
"use client";

import { useRef, useState } from "react";
import { clearDraft, useDraft } from "@/lib/draft";
import { ImageDown, Upload } from "lucide-react";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import OptionSelect from "@/components/ui/OptionSelect";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import { useConfirm } from "@/components/ui/useConfirm";
import { PLATFORMS } from "@/config/settings";
import ProductThumb from "@/components/products/ProductThumb";
import { resizeImageToDataUrl } from "@/lib/image";
import { fetchProductPreview } from "@/lib/productPreview";
import { fetchEquipment, updateEquipment } from "@/lib/equipment";
import {
  createProduct,
  updateProduct,
  type Product,
} from "@/lib/products";

type Props = {
  product?: Product;
  onDone: (createdId?: string) => void;
  onCancel: () => void;
};

export default function ProductForm({ product, onDone, onCancel: cancelProp }: Props) {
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
        onDone();
      } else {
        const id = await createProduct(payload);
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
      <Modal title={product ? "แก้ไขสินค้า" : "เพิ่มสินค้ารีวิว"} onClose={onCancel}>
        <form onSubmit={handleSubmit} className="space-y-5">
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
      </Modal>
      {dialog}
    </>
  );
}
'@

# ---------- components/studio/CalendarTab.tsx ----------
Write-ProjectFile "components/studio/CalendarTab.tsx" @'
"use client";

import { useMemo, useState } from "react";
import { CalendarClock, ChevronRight } from "lucide-react";
import ClipCalendar from "@/components/posts/ClipCalendar";
import ClipDetail from "@/components/posts/ClipDetail";
import CoverImage from "@/components/posts/CoverImage";
import StatusBadge from "@/components/posts/StatusBadge";
import { formatDateTime } from "@/lib/format";
import type { Clip } from "@/lib/clips";
import type { Product } from "@/lib/products";
import type { Todo } from "@/lib/todos";

type Props = {
  clips: Clip[];
  products: Product[];
  todos: Todo[];
  initialDay?: string | null;
  initialClipId?: string | null;
  onChanged: () => void;
};

// แท็บปฏิทิน: กดวันเพื่อจด To do และดูคลิปที่ตั้งลง
export default function CalendarTab({ clips, products, todos, initialDay, initialClipId, onChanged }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(initialClipId ?? null);

  const productName = (id: string | null) => products.find((p) => p.id === id)?.name;

  const scheduled = useMemo(
    () =>
      clips
        .filter((c) => c.publish_at && c.status !== "ลงแล้ว")
        .sort((a, b) => new Date(a.publish_at as string).getTime() - new Date(b.publish_at as string).getTime())
        .slice(0, 5),
    [clips]
  );

  const selected = clips.find((c) => c.id === selectedId);

  return (
    <div className="space-y-5">
      <ClipCalendar
        clips={clips}
        todos={todos}
        initialDay={initialDay}
        onOpen={setSelectedId}
        onTodosChanged={onChanged}
      />

      {scheduled.length > 0 && (
        <section className="rounded-[28px] border border-white/70 bg-white/55 p-4 shadow-glass backdrop-blur-2xl">
          <h2 className="mb-3 text-sm font-semibold">คลิปที่จะลงเร็วๆ นี้</h2>
          <ul className="space-y-2">
            {scheduled.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className="flex w-full items-center gap-3 rounded-2xl bg-white/50 p-2 text-left transition hover:bg-white/80"
                >
                  <CoverImage coverId={c.cover_drive_id} alt={c.title} width={120} className="h-12 w-9 shrink-0 rounded-xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{c.title}</span>
                    <span className="flex items-center gap-1 truncate text-xs text-muted">
                      <CalendarClock className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                      {formatDateTime(c.publish_at as string)}
                      {productName(c.product_id) ? ` · ${productName(c.product_id)}` : ""}
                    </span>
                  </span>
                  <StatusBadge status={c.status} />
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {selected && <ClipDetail clip={selected} onClose={() => setSelectedId(null)} onChanged={onChanged} />}
    </div>
  );
}
'@

# ---------- components/studio/LibraryTab.tsx ----------
Write-ProjectFile "components/studio/LibraryTab.tsx" @'
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search, Video, X } from "lucide-react";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Select from "@/components/ui/Select";
import ClipDetail from "@/components/posts/ClipDetail";
import CoverImage from "@/components/posts/CoverImage";
import StatusBadge from "@/components/posts/StatusBadge";
import { CLIP_STATUSES } from "@/config/settings";
import { formatDateTime } from "@/lib/format";
import type { Clip } from "@/lib/clips";
import type { Product } from "@/lib/products";

type Props = {
  clips: Clip[];
  products: Product[];
  onChanged: () => void;
};

type Sort = "newest" | "oldest" | "publish";

const dayOf = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// แท็บคลังคลิป: การ์ดคลิปทั้งหมด กรองตามสินค้า สถานะ วันที่ลง หรือค้นหา
export default function LibraryTab({ clips, products, onChanged }: Props) {
  const [search, setSearch] = useState("");
  const [productId, setProductId] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const productName = (id: string | null) => products.find((p) => p.id === id)?.name;

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = clips.filter((c) => {
      if (productId && c.product_id !== productId) return false;
      if (status && c.status !== status) return false;
      if (from || to) {
        if (!c.publish_at) return false;
        const d = dayOf(c.publish_at);
        if (from && d < from) return false;
        if (to && d > to) return false;
      }
      if (q) {
        const text = `${c.title} ${c.description ?? ""} ${c.caption ?? ""} ${productName(c.product_id) ?? ""}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
    const t = (v: string) => new Date(v).getTime();
    if (sort === "oldest") return list.sort((a, b) => t(a.created_at) - t(b.created_at));
    if (sort === "publish")
      return list.sort((a, b) => {
        if (!a.publish_at && !b.publish_at) return 0;
        if (!a.publish_at) return 1;
        if (!b.publish_at) return -1;
        return t(a.publish_at) - t(b.publish_at);
      });
    return list.sort((a, b) => t(b.created_at) - t(a.created_at));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clips, products, search, productId, status, from, to, sort]);

  const filtering = Boolean(search.trim() || productId || status || from || to);
  const selected = clips.find((c) => c.id === selectedId);
  const label = "mb-1 block text-xs text-muted";

  if (clips.length === 0) {
    return (
      <EmptyState
        icon={Video}
        title="ยังไม่มีคลิป"
        description="กด เพิ่มคลิป เพื่อบันทึกคลิปแรก คลิปทั้งหมดจะมาอยู่ที่นี่เป็นการ์ด"
        action={
          <Button href="/posts/new">
            <Plus className="h-4 w-4" strokeWidth={2} />
            เพิ่มคลิป
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-[28px] border border-white/70 bg-white/55 p-4 shadow-glass backdrop-blur-2xl">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" strokeWidth={1.75} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหารหัสคลิป สินค้า หรือแคปชั่น"
            className="w-full rounded-2xl border border-white/70 bg-white/70 py-2.5 pl-11 pr-4 text-sm outline-none placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent/10"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div>
            <span className={label}>สินค้า</span>
            <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
              <option value="">ทุกสินค้า</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <span className={label}>สถานะ</span>
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">ทุกสถานะ</option>
              {CLIP_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <span className={label}>ลงตั้งแต่วันที่</span>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-full rounded-2xl border border-white/70 bg-white/70 px-3 py-[11px] text-sm outline-none"
            />
          </div>
          <div>
            <span className={label}>ถึงวันที่</span>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-full rounded-2xl border border-white/70 bg-white/70 px-3 py-[11px] text-sm outline-none"
            />
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="w-44">
            <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="เรียงลำดับ">
              <option value="newest">เพิ่มล่าสุดก่อน</option>
              <option value="oldest">เพิ่มเก่าสุดก่อน</option>
              <option value="publish">ตามวันที่ลง</option>
            </Select>
          </div>
          <div className="flex items-center gap-3 text-sm text-muted">
            <span>
              {shown.length} / {clips.length} คลิป
            </span>
            {filtering && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setProductId("");
                  setStatus("");
                  setFrom("");
                  setTo("");
                }}
                className="inline-flex items-center gap-1 text-accent hover:underline"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} />
                ล้าง
              </button>
            )}
          </div>
        </div>
      </section>

      {shown.length === 0 ? (
        <EmptyState icon={Search} title="ไม่พบคลิปที่ตรงกับตัวกรอง" description="ลองเปลี่ยนสินค้า สถานะ หรือช่วงวันที่" />
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {shown.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => setSelectedId(c.id)}
                className="group block w-full overflow-hidden rounded-3xl border border-white/70 bg-white/55 text-left shadow-glass backdrop-blur-2xl transition hover:bg-white/80 active:scale-[0.99]"
              >
                <div className="relative">
                  <CoverImage coverId={c.cover_drive_id} alt={c.title} width={400} className="aspect-[9/16] w-full" />
                  <div className="absolute left-2.5 top-2.5">
                    <StatusBadge status={c.status} />
                  </div>
                </div>
                <div className="space-y-1 p-3">
                  <p className="truncate text-sm font-semibold">{c.title}</p>
                  {productName(c.product_id) && (
                    <p className="truncate text-xs text-accent">{productName(c.product_id)}</p>
                  )}
                  {c.caption && <p className="line-clamp-2 text-xs leading-relaxed text-muted">{c.caption}</p>}
                  <p className="pt-0.5 text-[11px] text-muted">
                    {c.publish_at ? `ลง ${formatDateTime(c.publish_at)}` : "ยังไม่กำหนดวันลง"}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-center text-xs text-muted">
        อยากดูคลิปแยกตามสินค้า ไปที่{" "}
        <Link href="/products" className="text-accent hover:underline">
          หน้าสินค้า
        </Link>
      </p>

      {selected && <ClipDetail clip={selected} onClose={() => setSelectedId(null)} onChanged={onChanged} />}
    </div>
  );
}
'@

# ---------- components/studio/StudioWorkspace.tsx ----------
Write-ProjectFile "components/studio/StudioWorkspace.tsx" @'
"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Clapperboard, LayoutGrid, Lightbulb, ShieldAlert } from "lucide-react";
import Tabs from "@/components/ui/Tabs";
import IdeasTab from "@/components/studio/IdeasTab";
import ShotsTab from "@/components/studio/ShotsTab";
import CalendarTab from "@/components/studio/CalendarTab";
import LibraryTab from "@/components/studio/LibraryTab";
import WordCheckTab from "@/components/studio/WordCheckTab";
import { fetchClips, type Clip } from "@/lib/clips";
import { fetchProducts, type Product } from "@/lib/products";
import { fetchShots, type Shot } from "@/lib/shots";
import { fetchTodos, type Todo } from "@/lib/todos";

type TabKey = "calendar" | "library" | "ideas" | "shots" | "words";

// หน้าคอนเทนต์: วางแผนโพสต์วันนี้ ไอเดีย/สคริปต์ ช็อตถ่ายทำ และตรวจคำเสี่ยง
export default function StudioWorkspace() {
  const [tab, setTab] = useState<TabKey>("calendar");
  const [todos, setTodos] = useState<Todo[]>([]);
  const [initialDay, setInitialDay] = useState<string | null>(null);
  const [initialClip, setInitialClip] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [clips, setClips] = useState<Clip[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [shots, setShots] = useState<Shot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [c, p] = await Promise.all([fetchClips(), fetchProducts()]);
      setClips(c);
      setProducts(p);
      setError("");
    } catch {
      setError("โหลดข้อมูลไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง");
    }
    try {
      setTodos(await fetchTodos());
    } catch {
      setTodos([]); // ยังไม่ได้รัน SQL ตาราง todos
    }
    try {
      setShots(await fetchShots());
    } catch {
      setShots([]);
      setError((e) => e || "โหลดช็อตไม่สำเร็จ (ตรวจว่ารัน SQL ของสเต็ป 19 แล้ว)");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // เปิดจากการแจ้งเตือน: ?day=YYYY-MM-DD หรือ ?clip=ID หรือ ?tab=library
    try {
      const q = new URLSearchParams(window.location.search);
      const day = q.get("day");
      const clip = q.get("clip");
      const t = q.get("tab");
      if (day) setInitialDay(day);
      if (clip) setInitialClip(clip);
      if (t === "library" || t === "ideas" || t === "shots" || t === "words") setTab(t);
    } catch {
      // ไม่เป็นไร
    }
    setReady(true);
    load();
    const onChanged = () => load();
    window.addEventListener("uploads-changed", onChanged);
    return () => window.removeEventListener("uploads-changed", onChanged);
  }, [load]);

  if (loading || !ready) return <p className="text-sm text-muted">กำลังโหลด...</p>;

  return (
    <div className="space-y-5">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Tabs
        tabs={[
          { value: "calendar", label: "ปฏิทิน", icon: <CalendarDays className="h-4 w-4" strokeWidth={1.75} /> },
          { value: "library", label: "คลังคลิป", icon: <LayoutGrid className="h-4 w-4" strokeWidth={1.75} /> },
          { value: "ideas", label: "ไอเดีย/สคริปต์", icon: <Lightbulb className="h-4 w-4" strokeWidth={1.75} /> },
          { value: "shots", label: "ช็อตถ่ายทำ", icon: <Clapperboard className="h-4 w-4" strokeWidth={1.75} /> },
          { value: "words", label: "ตรวจคำเสี่ยง", icon: <ShieldAlert className="h-4 w-4" strokeWidth={1.75} /> },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "calendar" && (
        <CalendarTab
          clips={clips}
          products={products}
          todos={todos}
          initialDay={initialDay}
          initialClipId={initialClip}
          onChanged={load}
        />
      )}
      {tab === "library" && <LibraryTab clips={clips} products={products} onChanged={load} />}
      {tab === "ideas" && <IdeasTab clips={clips} products={products} onChanged={load} />}
      {tab === "shots" && <ShotsTab shots={shots} clips={clips} onChanged={load} />}
      {tab === "words" && <WordCheckTab />}
    </div>
  );
}
'@

# ---------- config/navigation.ts ----------
Write-ProjectFile "config/navigation.ts" @'
import {
  LayoutDashboard,
  ShoppingBag,
  CalendarDays,
  TrendingUp,
  Megaphone,
  Camera,
  type LucideIcon,
} from "lucide-react";

export const APP_NAME = "Affiliate Hub";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

export const NAV_ITEMS: NavItem[] = [
  { label: "ภาพรวม", href: "/dashboard", icon: LayoutDashboard },
  { label: "คอนเทนต์", href: "/studio", icon: CalendarDays },
  { label: "สินค้า", href: "/products", icon: ShoppingBag },
  { label: "อุปกรณ์", href: "/equipment", icon: Camera },
  { label: "โฆษณา", href: "/ads", icon: Megaphone },
  { label: "ยอดขาย", href: "/sales", icon: TrendingUp },
];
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
  done: boolean;
  created_at: string;
};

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

export async function createTodo(title: string, startDate: string, endDate: string | null): Promise<void> {
  const { error } = await supabase
    .from("todos")
    .insert({ title, start_date: startDate, end_date: endDate, done: false });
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
Write-Host "DONE. Step 30 files are in place (10 files). Now run step30.sql in Supabase SQL Editor." -ForegroundColor Green
