# Affiliate Hub - Step 21: simpler clip form, phone upload fix, dashboard shortcuts
# Run this inside the affiliate-hub folder (same level as package.json)

$ErrorActionPreference = "Stop"

if (-not (Test-Path "package.json")) {
  Write-Host "ERROR: package.json not found. Run this script inside the affiliate-hub folder." -ForegroundColor Red
  exit 1
}
if (-not (Test-Path "components/studio/StudioWorkspace.tsx")) {
  Write-Host "ERROR: components/studio/StudioWorkspace.tsx not found. Run step19-studio.ps1 first." -ForegroundColor Red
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
  AlertCircle,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Coins,
  Package,
  Plus,
  Send,
  Wallet,
} from "lucide-react";
import type { ReactNode } from "react";
import SectionCard from "@/components/ui/SectionCard";
import { fetchAds, type Ad } from "@/lib/ads";
import { fetchClips, type Clip } from "@/lib/clips";
import { currentMonthKey, monthLabel } from "@/lib/clipStats";
import { checkDriveStatus, type DriveStatus } from "@/lib/driveStatus";
import { fetchEquipment, formatBaht, type EquipmentItem } from "@/lib/equipment";
import { formatDateTime } from "@/lib/format";
import { commissionByClip } from "@/lib/profit";
import { fetchProducts, type Product } from "@/lib/products";
import { fetchSales, type Sale } from "@/lib/sales";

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

type Todo = { text: string; href: string };

export default function DashboardWorkspace() {
  const [clips, setClips] = useState<Clip[] | null>(null);
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [ads, setAds] = useState<Ad[]>([]);
  const [drive, setDrive] = useState<DriveStatus | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([fetchClips(), fetchEquipment(), fetchProducts(), fetchSales(), fetchAds()])
      .then(([c, e, p, s, a]) => {
        setClips(c);
        setEquipment(e);
        setProducts(p);
        setSales(s);
        setAds(a);
      })
      .catch(() => setError("โหลดข้อมูลไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง"));
    checkDriveStatus().then(setDrive);
  }, []);

  const data = useMemo(() => {
    if (!clips) return null;
    const month = currentMonthKey();
    const now = Date.now();

    const monthSales = sales.filter((s) => s.order_date.slice(0, 7) === month);
    const monthCommission = monthSales.reduce((n, s) => n + s.commission_amount, 0);
    const monthAds = ads
      .filter((a) => a.start_date.slice(0, 7) === month)
      .reduce((n, a) => n + a.budget, 0);
    const published = clips.filter(
      (c) =>
        c.status === "ลงแล้ว" &&
        (c.publish_at ?? c.created_at).slice(0, 7) === month
    ).length;

    const equipmentTotal = equipment.reduce((n, i) => n + i.price, 0);
    const sampleTotal = products.reduce((n, p) => n + p.sample_cost, 0);
    const adTotal = ads.reduce((n, a) => n + a.budget, 0);
    const invested = equipmentTotal + sampleTotal + adTotal;
    const earned = sales.reduce((n, s) => n + s.commission_amount, 0);

    const todos: Todo[] = [];
    const overdue = clips.filter(
      (c) => c.status !== "ลงแล้ว" && c.publish_at && new Date(c.publish_at).getTime() < now
    );
    if (overdue.length)
      todos.push({ text: `${overdue.length} คลิปเลยกำหนดลงแล้วแต่ยังไม่ได้เปลี่ยนเป็น "ลงแล้ว"`, href: "/posts" });
    const noDate = clips.filter((c) => c.status === "พร้อมลง" && !c.publish_at);
    if (noDate.length)
      todos.push({ text: `${noDate.length} คลิปพร้อมลงแต่ยังไม่กำหนดวันเวลาที่จะลง`, href: "/posts" });
    const stale = clips.filter(
      (c) =>
        c.status === "ตัดแล้ว" &&
        c.edit_date &&
        now - new Date(`${c.edit_date}T00:00:00`).getTime() > 3 * DAY
    );
    if (stale.length)
      todos.push({ text: `${stale.length} คลิปตัดแล้วค้างเกิน 3 วัน ยังไม่ถึงขั้นพร้อมลง`, href: "/posts" });
    const noFiles = clips.filter(
      (c) => c.status === "พร้อมลง" && (!c.video_drive_url || !c.cover_drive_url)
    );
    if (noFiles.length)
      todos.push({ text: `${noFiles.length} คลิปพร้อมลงแต่ยังไม่มีไฟล์คลิปหรือปกใน Drive`, href: "/posts" });
    const unlinked = sales.filter((s) => !s.clip_id).length;
    if (unlinked)
      todos.push({ text: `${unlinked} รายการยอดขายยังไม่ผูกกับคลิป`, href: "/sales" });

    const byClip = commissionByClip(sales);
    const top = Array.from(byClip.entries())
      .map(([id, commission]) => ({ clip: clips.find((c) => c.id === id), commission }))
      .filter((x) => x.clip)
      .sort((a, b) => b.commission - a.commission)
      .slice(0, 5);

    const upcoming = clips
      .filter((c) => c.status !== "ลงแล้ว" && c.publish_at && new Date(c.publish_at).getTime() >= now)
      .sort((a, b) => a.publish_at!.localeCompare(b.publish_at!))
      .slice(0, 5);

    return {
      month,
      monthCommission,
      monthAds,
      published,
      invested,
      earned,
      todos,
      top,
      upcoming,
      equipmentTotal,
    };
  }, [clips, equipment, products, sales, ads]);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!data) return <p className="text-sm text-muted">กำลังโหลด...</p>;

  const monthNet = data.monthCommission - data.monthAds;
  const paybackPct =
    data.invested > 0 ? Math.min(100, Math.round((data.earned / data.invested) * 100)) : 0;
  const net = data.earned - data.invested;

  const todos: Todo[] = [...data.todos];
  if (drive && !drive.ok)
    todos.unshift({ text: "การเชื่อมต่อ Google Drive หมดอายุ กดเพื่อดูวิธีเชื่อมใหม่", href: "/settings" });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3">
        {[
          { href: "/posts/new", label: "เพิ่มคลิป", Icon: Plus },
          { href: "/studio", label: "วันนี้ต้องลงอะไร", Icon: CalendarCheck },
          { href: "/products", label: "ฟุตเทจ / สินค้า", Icon: Package },
        ].map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex flex-col items-center gap-2 rounded-[28px] border border-white/70 bg-white/60 px-2 py-4 text-center text-xs font-medium shadow-glass backdrop-blur-2xl transition hover:bg-white/85 sm:text-sm"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent">
              <Icon className="h-5 w-5" strokeWidth={1.75} />
            </span>
            {label}
          </Link>
        ))}
      </div>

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

      <section className="rounded-[32px] border border-white/70 bg-gradient-to-br from-[#c7d2fe]/60 via-white/40 to-[#a7f3d0]/50 p-6 shadow-glass backdrop-blur-2xl md:p-8">
        <p className="text-sm text-muted">คืนทุนแล้ว</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight">{paybackPct}%</p>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/70">
          <div className="h-full rounded-full bg-gradient-to-r from-[#8fa3ff] to-[#7be0c3]" style={{ width: `${paybackPct}%` }} />
        </div>
        <div className="mt-4 grid gap-2 text-sm text-muted sm:grid-cols-3">
          <span>ลงทุนทั้งหมด <b className="text-ink">{formatBaht(data.invested)}</b></span>
          <span>ค่าคอมที่ได้ทั้งหมด <b className="text-ink">{formatBaht(data.earned)}</b></span>
          <span>
            {net >= 0 ? "กำไรสุทธิ " : "ยังเหลืออีก "}
            <b className={net >= 0 ? "text-emerald-600" : "text-ink"}>{formatBaht(Math.abs(net))}</b>
          </span>
        </div>
        <p className="mt-3 text-xs text-muted">
          ลงทุน = อุปกรณ์ + ต้นทุนสินค้าที่ซื้อมารีวิว + ค่าแอดทั้งหมด
        </p>
      </section>

      <SectionCard title="สิ่งที่ควรทำ" description="ระบบเช็คของที่ค้างให้อัตโนมัติ">
        {todos.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
            ไม่มีอะไรค้าง เรียบร้อยดี
          </p>
        ) : (
          <ul className="space-y-2">
            {todos.map((t) => (
              <li key={t.text}>
                <Link
                  href={t.href}
                  className="flex items-center gap-3 rounded-2xl bg-white/50 px-4 py-3 text-sm transition hover:bg-white/80"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" strokeWidth={1.75} />
                  <span className="flex-1">{t.text}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <div className="grid gap-5 md:grid-cols-2">
        <SectionCard title="คลิปที่จะลงเร็วๆ นี้">
          {data.upcoming.length === 0 ? (
            <p className="text-sm text-muted">ยังไม่มีคลิปที่กำหนดวันลง</p>
          ) : (
            <ul className="space-y-2">
              {data.upcoming.map((c) => (
                <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-white/50 px-4 py-3 text-sm">
                  <CalendarClock className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{c.title}</span>
                    <span className="block text-xs text-muted">{formatDateTime(c.publish_at!)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="คลิปที่ทำเงินสูงสุด" description="จากค่าคอมทั้งหมด">
          {data.top.length === 0 ? (
            <p className="text-sm text-muted">ยังไม่มียอดขายที่ผูกกับคลิป</p>
          ) : (
            <ol className="space-y-2">
              {data.top.map((t, i) => (
                <li key={t.clip!.id} className="flex items-center gap-3 rounded-2xl bg-white/50 px-4 py-3 text-sm">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{t.clip!.title}</span>
                  <span className="shrink-0 font-semibold">{formatBaht(t.commission)}</span>
                </li>
              ))}
            </ol>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
'@

# ---------- components/footage/FootageUploadModal.tsx ----------
Write-ProjectFile "components/footage/FootageUploadModal.tsx" @'
"use client";

import { useRef, useState } from "react";
import { Film, Plus, Upload, X } from "lucide-react";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import ProductForm from "@/components/products/ProductForm";
import ProductThumb from "@/components/products/ProductThumb";
import { FOOTAGE_STATUSES, FOOTAGE_TAGS } from "@/config/footage";
import { formatSize } from "@/lib/footage";
import { isVideoOrImage } from "@/lib/mime";
import { uploadFootageFile } from "@/lib/footageUpload";
import type { Product } from "@/lib/products";
import { enqueueUploads } from "@/lib/uploadQueue";

type Props = {
  products: Product[];
  presetProductId?: string;
  reloadProducts: () => Promise<void>;
  onCancel: () => void;
  onQueued: (message: string) => void;
};

const NEW = "__new__";
const today = () => new Date().toLocaleDateString("en-CA");

export default function FootageUploadModal({
  products,
  presetProductId,
  reloadProducts,
  onCancel,
  onQueued,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [productId, setProductId] = useState(presetProductId ?? products[0]?.id ?? "");
  const [creating, setCreating] = useState(products.length === 0);
  const [date, setDate] = useState(today());
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [status, setStatus] = useState<string>(FOOTAGE_STATUSES[0]);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");

  const product = products.find((p) => p.id === productId);

  // เลือก "สินค้าใหม่" -> เปิดฟอร์มสินค้าเต็ม (ข้อมูลครบเหมือนหน้าสินค้า) แล้วกลับมาที่นี่
  if (creating) {
    return (
      <ProductForm
        onCancel={() => {
          setCreating(false);
          if (products.length === 0) onCancel();
        }}
        onDone={async (id) => {
          await reloadProducts();
          if (id) setProductId(id);
          setCreating(false);
        }}
      />
    );
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    const picked = Array.from(list).filter(isVideoOrImage);
    if (picked.length < list.length) setError("บางไฟล์ไม่ใช่ภาพหรือวิดีโอ จึงไม่ถูกเพิ่ม");
    setFiles((cur) => [...cur, ...picked]);
  }

  function handleStart() {
    setError("");
    if (!product) {
      setError("กรุณาเลือกสินค้า");
      return;
    }
    if (files.length === 0) {
      setError("กรุณาเลือกไฟล์ฟุตเทจอย่างน้อย 1 ไฟล์");
      return;
    }
    const meta = {
      productId: product.id,
      productName: product.name,
      shootDate: date,
      tags,
      status,
      note: note.trim() || null,
      linkUrl: link.trim() || product.product_url || null,
    };
    enqueueUploads(
      files.map((file) => ({
        label: `${product.name} · ${file.name}`,
        run: (onProgress) => uploadFootageFile(file, meta, onProgress),
      }))
    );
    onQueued(
      `เริ่มอัปโหลด ${files.length} ไฟล์เบื้องหลังแล้ว ดูความคืบหน้าได้ที่กล่องมุมขวาล่าง (อย่าปิดแท็บเบราว์เซอร์จนกว่าจะเสร็จ)`
    );
  }

  return (
    <Modal
      title="อัปโหลดฟุตเทจ"
      description="กดอัปโหลดแล้วปิดหน้านี้ได้เลย ระบบอัปโหลดต่อเบื้องหลัง จัดเข้าโฟลเดอร์ ฟุตเทจ / สินค้า / วันที่ ใน Drive ให้เอง"
      onClose={onCancel}
      wide
    >
      <div className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="สินค้า">
            <div className="flex items-center gap-3">
              <ProductThumb src={product?.image_url} alt={product?.name ?? "สินค้า"} className="h-11 w-11 shrink-0 rounded-2xl" />
              <Select
                value={productId}
                onChange={(e) => {
                  if (e.target.value === NEW) setCreating(true);
                  else setProductId(e.target.value);
                }}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
                <option value={NEW}>+ สินค้าใหม่ (กรอกข้อมูลสินค้าครบ)</option>
              </Select>
            </div>
          </Field>
          <Field label="วันที่ถ่าย" hint="ใช้เป็นชื่อโฟลเดอร์ย่อย">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field
            label="ลิงก์ข้อมูลอื่นๆ"
            hint={product?.product_url ? "เว้นว่างไว้ = ใช้ลิงก์สินค้าที่บันทึกไว้" : "เช่น ลิงก์รีวิว ลิงก์อ้างอิง"}
          >
            <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." />
          </Field>
          <Field label="สถานะ">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              {FOOTAGE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {product && (
          <p className="rounded-2xl bg-white/50 px-4 py-2.5 text-xs text-muted">
            ข้อมูลสินค้า: {[product.brand, product.platform].filter(Boolean).join(" · ") || "ยังไม่ระบุแบรนด์/แพลตฟอร์ม"} ·
            ค่าคอม {product.commission_rate}% · แก้ไขข้อมูลสินค้าได้ที่แท็บ รายการสินค้า
          </p>
        )}

        <div>
          <span className="mb-1.5 block text-sm font-medium">แท็กช็อต (ใช้กับทุกไฟล์ในครั้งนี้)</span>
          <div className="flex flex-wrap gap-2">
            {FOOTAGE_TAGS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTags((c) => (c.includes(t) ? c.filter((x) => x !== t) : [...c, t]))}
                className={`rounded-full border px-3.5 py-1.5 text-sm transition ${
                  tags.includes(t)
                    ? "border-accent bg-accent-soft font-medium text-accent"
                    : "border-white/70 bg-white/50 text-muted hover:text-ink"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <Field label="โน้ต">
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น ถ่ายหน้าต่างแสงธรรมชาติ / เทคที่ 2 ดีสุด" />
        </Field>

        <input
          ref={inputRef}
          type="file"
          accept="video/*,image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex w-full flex-col items-center gap-2 rounded-3xl border border-dashed border-accent/40 bg-white/40 px-6 py-8 text-sm text-muted transition hover:bg-white/70"
        >
          <Upload className="h-6 w-6 text-accent" strokeWidth={1.75} />
          กดเพื่อเลือกไฟล์ฟุตเทจ (เลือกได้หลายไฟล์ เพิ่มทีหลังได้)
        </button>

        {files.length > 0 && (
          <ul className="space-y-2">
            {files.map((f, i) => (
              <li key={i} className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/50 px-4 py-3 text-sm">
                <Film className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="shrink-0 text-xs text-muted">{formatSize(f.size)}</span>
                <button
                  type="button"
                  aria-label="เอาไฟล์นี้ออก"
                  onClick={() => setFiles((cur) => cur.filter((_, idx) => idx !== i))}
                  className="rounded-full p-1 text-muted hover:bg-white hover:text-ink"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex flex-wrap justify-between gap-3">
          <Button variant="secondary" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            เพิ่มสินค้าใหม่
          </Button>
          <div className="flex gap-3">
            <Button variant="secondary" onClick={onCancel}>
              ยกเลิก
            </Button>
            <Button onClick={handleStart} disabled={files.length === 0}>
              เริ่มอัปโหลด {files.length > 0 ? `${files.length} ไฟล์` : ""}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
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
import { enqueueUploads } from "@/lib/uploadQueue";

type Props = {
  clip?: Clip; // ถ้ามี = โหมดแก้ไขคลิปเดิม ถ้าไม่มี = สร้างคลิปใหม่
  onDone: (notice?: string) => void;
  onCancel?: () => void;
};

function todayLocal(): string {
  return new Date().toLocaleDateString("en-CA");
}

export default function ClipForm({ clip, onDone, onCancel }: Props) {
  const editing = Boolean(clip);
  const { confirm, dialog } = useConfirm();

  const [description, setDescription] = useState(clip?.description ?? "");
  const [productId, setProductId] = useState(clip?.product_id ?? "");
  const [products, setProducts] = useState<Product[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);

  const [shots, setShots] = useState<Shot[]>([]);
  const [allClips, setAllClips] = useState<Clip[]>([]);
  const [footages, setFootages] = useState<Footage[]>([]);
  const [shotIds, setShotIds] = useState<string[]>(clip?.shot_ids ?? []);
  const [hookId, setHookId] = useState(clip?.hook_shot_id ?? "");
  const [footageIds, setFootageIds] = useState<string[]>(clip?.footage_ids ?? []);

  useEffect(() => {
    fetchProducts().then(setProducts).catch(() => setProducts([]));
    fetchTemplates().then(setTemplates).catch(() => setTemplates([]));
    fetchShots().then(setShots).catch(() => setShots([]));
    fetchClips().then(setAllClips).catch(() => setAllClips([]));
    fetchFootages().then(setFootages).catch(() => setFootages([]));
  }, []);
  const usage = useMemo(() => shotUsage(allClips, clip?.id), [allClips, clip?.id]);
  const [editDate, setEditDate] = useState(clip?.edit_date ?? todayLocal());
  const [publishAt, setPublishAt] = useState(
    toDateTimeLocal(clip?.publish_at ?? null)
  );
  const [status, setStatus] = useState(clip?.status ?? "พร้อมลง");
  const [platforms, setPlatforms] = useState<string[]>(clip?.platforms ?? []);
  // แคปชั่นและแฮชแท็กรวมเป็นช่องเดียว (คลิปเก่าที่แยกไว้ จะถูกรวมให้ตอนเปิดแก้ไข)
  const [caption, setCaption] = useState(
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
              accept="image/*"
              file={coverFile}
              onChange={setCoverFile}
              hint="รูปภาพ (แนะนำแนวตั้ง)"
              disabled={saving}
            />
            <FilePicker
              label="ไฟล์คลิป"
              accept="video/*"
              file={videoFile}
              onChange={setVideoFile}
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
            <Select value={productId} onChange={(e) => setProductId(e.target.value)} disabled={saving}>
              <option value="">ไม่ระบุสินค้า</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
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
            <Field label="วันที่ตัดคลิป" hint="ใช้ตั้งชื่ออัตโนมัติ เช่น 1612-2026_01">
              <Input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} disabled={saving} />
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

# ---------- components/ui/More.tsx ----------
Write-ProjectFile "components/ui/More.tsx" @'
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

type Props = {
  title: string;
  hint?: string;
  defaultOpen?: boolean;
  children: ReactNode;
};

// ส่วนที่พับเก็บไว้ (ไม่บังคับกรอก) ทำให้ฟอร์มสั้นลง กดเพื่อขยายดู
export default function More({ title, hint, defaultOpen, children }: Props) {
  return (
    <details
      open={defaultOpen}
      className="group rounded-3xl border border-white/70 bg-white/40 px-5 py-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <span>
          {title}
          {hint && <span className="mt-0.5 block text-xs font-normal text-muted">{hint}</span>}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted transition group-open:rotate-180" strokeWidth={1.75} />
      </summary>
      <div className="mt-4 space-y-5">{children}</div>
    </details>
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
    { kind, fileName, mimeType, size: file.size }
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

# ---------- lib/footageUpload.ts ----------
Write-ProjectFile "lib/footageUpload.ts" @'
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
'@

# ---------- lib/mime.ts ----------
Write-ProjectFile "lib/mime.ts" @'
// มือถือบางรุ่นไม่ส่งชนิดไฟล์ (file.type ว่าง) จึงเดาจากนามสกุลไฟล์แทน
const BY_EXT: Record<string, string> = {
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  avi: "video/x-msvideo",
  mkv: "video/x-matroska",
  "3gp": "video/3gpp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
};

export function fileMime(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return BY_EXT[ext] ?? "";
}

export const isVideoOrImage = (file: File): boolean => {
  const m = fileMime(file);
  return m.startsWith("video/") || m.startsWith("image/");
};
'@

Write-Host ""
Write-Host "DONE. Step 21 files are in place (7 files)." -ForegroundColor Green
