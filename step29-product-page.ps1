# Affiliate Hub - Step 29: full-page product view, content calendar, equipment linked to product, small dashboard buttons
# Run this inside the affiliate-hub folder (same level as package.json)

$ErrorActionPreference = "Stop"

if (-not (Test-Path "package.json")) {
  Write-Host "ERROR: package.json not found. Run this script inside the affiliate-hub folder." -ForegroundColor Red
  exit 1
}
if (-not ((Test-Path "components/equipment/EquipmentNewView.tsx") -and (Test-Path "components/ui/Frame.tsx"))) {
  Write-Host "ERROR: Step 28 not found. Run step25 to step28 first." -ForegroundColor Red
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

# ---------- app/products/view/page.tsx ----------
Write-ProjectFile "app/products/view/page.tsx" @'
import { ArrowLeft } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import Button from "@/components/ui/Button";
import ProductView from "@/components/products/ProductView";

export default function ProductViewPage() {
  return (
    <AppShell
      title="สินค้า"
      action={
        <Button href="/products" variant="secondary">
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          กลับ
        </Button>
      }
    >
      <ProductView />
    </AppShell>
  );
}
'@

# ---------- app/studio/page.tsx ----------
Write-ProjectFile "app/studio/page.tsx" @'
import { Plus } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import Button from "@/components/ui/Button";
import StudioWorkspace from "@/components/studio/StudioWorkspace";

export default function StudioPage() {
  return (
    <AppShell
      title="คอนเทนต์"
      description="ปฏิทินวันลงคลิป วางแผนโพสต์ ไอเดีย และช็อตถ่ายทำ"
      action={
        <Button href="/posts/new">
          <Plus className="h-4 w-4" strokeWidth={2} />
          เพิ่มคลิป
        </Button>
      }
    >
      <StudioWorkspace />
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
  AlertCircle,
  CalendarCheck,
  Camera,
  Clapperboard,
  Film,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Coins,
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
      todos.push({ text: `${overdue.length} คลิปเลยกำหนดลงแล้วแต่ยังไม่ได้เปลี่ยนเป็น "ลงแล้ว"`, href: "/studio" });
    const noDate = clips.filter((c) => c.status === "พร้อมลง" && !c.publish_at);
    if (noDate.length)
      todos.push({ text: `${noDate.length} คลิปพร้อมลงแต่ยังไม่กำหนดวันเวลาที่จะลง`, href: "/studio" });
    const stale = clips.filter(
      (c) =>
        c.status === "ตัดแล้ว" &&
        c.edit_date &&
        now - new Date(`${c.edit_date}T00:00:00`).getTime() > 3 * DAY
    );
    if (stale.length)
      todos.push({ text: `${stale.length} คลิปตัดแล้วค้างเกิน 3 วัน ยังไม่ถึงขั้นพร้อมลง`, href: "/studio" });
    const noFiles = clips.filter(
      (c) => c.status === "พร้อมลง" && (!c.video_drive_url || !c.cover_drive_url)
    );
    if (noFiles.length)
      todos.push({ text: `${noFiles.length} คลิปพร้อมลงแต่ยังไม่มีไฟล์คลิปหรือปกใน Drive`, href: "/studio" });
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
      <div className="flex flex-wrap gap-2">
        {[
          { href: "/posts/new", label: "เพิ่มคลิปที่ตัดเสร็จ", Icon: Clapperboard },
          { href: "/products/footage/new", label: "เพิ่มฟุตเทจ", Icon: Film },
          { href: "/equipment/new", label: "เพิ่มอุปกรณ์", Icon: Camera },
          { href: "/studio", label: "ปฏิทินคอนเทนต์", Icon: CalendarCheck },
        ].map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/60 px-3.5 py-2 text-xs font-medium shadow-glass backdrop-blur-2xl transition hover:bg-white/85 sm:text-sm"
          >
            <Icon className="h-4 w-4 text-accent" strokeWidth={1.75} />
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
import { createProduct } from "@/lib/products";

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
      if (item) await updateEquipment(item.id, payload);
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
                  ? "ผูกกับสินค้ารีวิวแล้ว (ปิดเพื่อยกเลิกการผูก สินค้ายังอยู่)"
                  : "ระบบสร้างสินค้าให้และผูกกันเอง ราคาไม่ถูกนับซ้ำในกำไรสินค้า"}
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

# ---------- components/equipment/EquipmentWorkspace.tsx ----------
Write-ProjectFile "components/equipment/EquipmentWorkspace.tsx" @'
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Pencil, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { hasDraft } from "@/lib/draft";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Select from "@/components/ui/Select";
import { useConfirm } from "@/components/ui/useConfirm";
import EquipmentForm from "@/components/equipment/EquipmentForm";
import ProductThumb from "@/components/products/ProductThumb";
import { formatDate } from "@/lib/format";
import { fetchEquipment, formatBaht, trashEquipment, type EquipmentItem } from "@/lib/equipment";

export default function EquipmentWorkspace() {
  const router = useRouter();
  const { confirm, dialog } = useConfirm();
  const [items, setItems] = useState<EquipmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<EquipmentItem | undefined>();
  const [categoryFilter, setCategoryFilter] = useState("");

  // มีข้อมูลที่กรอกค้างไว้ -> กลับไปหน้าเพิ่มอุปกรณ์ต่อ
  useEffect(() => {
    if (hasDraft("equipment-new")) router.push("/equipment/new");
  }, [router]);

  const load = useCallback(async () => {
    try {
      setItems(await fetchEquipment());
      setError("");
    } catch {
      setError("โหลดข้อมูลไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const total = useMemo(() => items.reduce((sum, i) => sum + i.price, 0), [items]);

  const categories = useMemo(() => Array.from(new Set(items.map((i) => i.category))), [items]);

  const shown = categoryFilter ? items.filter((i) => i.category === categoryFilter) : items;

  async function handleTrash(item: EquipmentItem) {
    const ok = await confirm({
      title: "ย้ายอุปกรณ์ไปถังขยะ?",
      message: `${item.name} จะถูกซ่อนจากรายการและไม่นับในยอดรวม ข้อมูลยังไม่ถูกลบถาวร`,
      confirmLabel: "ย้ายไปถังขยะ",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await trashEquipment(item.id);
      load();
    } catch {
      setError("ย้ายไปถังขยะไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
  }

  if (loading) return <p className="text-sm text-muted">กำลังโหลด...</p>;

  return (
    <div className="space-y-4">
      {error && <p className="text-sm text-red-600">{error}</p>}

      {items.length === 0 ? (
        <EmptyState
          icon={Camera}
          title="ยังไม่มีอุปกรณ์"
          description="บันทึกของที่ซื้อมาทำช่อง ระบบจะรวมเงินที่ลงทุนให้"
          action={
            <Button href="/equipment/new">
              <Plus className="h-4 w-4" strokeWidth={2} />
              เพิ่มอุปกรณ์ชิ้นแรก
            </Button>
          }
        />
      ) : (
        <>
          {/* แดชบอร์ดเล็ก: จำนวน + เงินรวม */}
          <div className="rounded-[28px] border border-white/70 bg-white/55 p-4 shadow-glass backdrop-blur-2xl">
            <p className="text-xs text-muted">เงินลงทุนอุปกรณ์</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] text-muted">อุปกรณ์ทั้งหมด</p>
                <p className="mt-0.5 text-lg font-semibold tracking-tight">{items.length} ชิ้น</p>
              </div>
              <div>
                <p className="text-[11px] text-muted">รวมเป็นเงิน</p>
                <p className="mt-0.5 text-lg font-semibold tracking-tight">{formatBaht(total)}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <h2 className="text-base font-semibold">รายการอุปกรณ์</h2>
            <Button href="/equipment/new">
              <Plus className="h-4 w-4" strokeWidth={2} />
              เพิ่มอุปกรณ์
            </Button>
          </div>

          {categories.length > 1 && (
            <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="">ทุกหมวดหมู่</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          )}

          <ul className="divide-y divide-white/60 overflow-hidden rounded-[28px] border border-white/70 bg-white/50 shadow-glass backdrop-blur-2xl">
            {shown.map((item) => (
              <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                <ProductThumb src={item.image_url} alt={item.name} className="h-12 w-12 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{item.name}</p>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {item.category}
                    {item.purchase_channel ? ` · ${item.purchase_channel}` : ""} · {formatDate(item.purchase_date)}
                  </p>
                  {item.product_id && (
                    <Link
                      href={`/products/view?id=${item.product_id}`}
                      className="mt-1 inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent"
                    >
                      <ShoppingBag className="h-3 w-3" strokeWidth={1.75} />
                      ใช้เป็นสินค้ารีวิวด้วย
                    </Link>
                  )}
                </div>
                <span className="shrink-0 text-sm font-semibold">{formatBaht(item.price)}</span>
                <span className="flex shrink-0 items-center">
                  <button
                    type="button"
                    aria-label="แก้ไข"
                    onClick={() => setEditing(item)}
                    className="rounded-full p-2 text-muted transition hover:bg-white hover:text-ink"
                  >
                    <Pencil className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    aria-label="ลบ"
                    onClick={() => handleTrash(item)}
                    className="rounded-full p-2 text-muted transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {editing && (
        <EquipmentForm
          key={editing.id}
          item={editing}
          onCancel={() => setEditing(undefined)}
          onDone={() => {
            setEditing(undefined);
            load();
          }}
        />
      )}
      {dialog}
    </div>
  );
}
'@

# ---------- components/footage/FootageNewView.tsx ----------
Write-ProjectFile "components/footage/FootageNewView.tsx" @'
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import FootageUploadModal from "@/components/footage/FootageUploadModal";
import { fetchProducts, type Product } from "@/lib/products";

// หน้าเพิ่มฟุตเทจแบบเต็มหน้า: เริ่มอัปโหลดแล้วกลับไปหน้าสินค้า อัปโหลดต่อเบื้องหลัง
export default function FootageNewView() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [preset, setPreset] = useState<string | undefined>();

  const load = useCallback(async () => {
    setProducts(await fetchProducts());
  }, []);

  useEffect(() => {
    try {
      const p = new URLSearchParams(window.location.search).get("product");
      if (p) setPreset(p);
    } catch {
      // อ่านลิงก์ไม่ได้ก็ข้าม
    }
    load().catch(() => setProducts([]));
  }, [load]);

  function back(productId?: string) {
    router.push(productId ? `/products/view?id=${encodeURIComponent(productId)}` : "/products");
  }

  if (!products) return <p className="text-sm text-muted">กำลังโหลด...</p>;

  return (
    <FootageUploadModal
      page
      products={products}
      presetProductId={preset}
      reloadProducts={load}
      onCancel={() => back(preset)}
      onQueued={(message, productId) => {
        try {
          sessionStorage.setItem("clip-notice", message);
        } catch {
          // ไม่เป็นไร
        }
        back(productId ?? preset);
      }}
    />
  );
}
'@

# ---------- components/posts/NewClipView.tsx ----------
Write-ProjectFile "components/posts/NewClipView.tsx" @'
"use client";

import { useRouter } from "next/navigation";
import ClipForm from "@/components/posts/ClipForm";

// หน้าเพิ่มคลิป: บันทึกเสร็จแล้วกลับไปหน้าสินค้า
export default function NewClipView() {
  const router = useRouter();

  // ถ้าเปิดมาจากสินค้า (?product=ID) กลับไปเปิดสินค้านั้นต่อ
  function backUrl() {
    try {
      const p = new URLSearchParams(window.location.search).get("product");
      if (p) return `/products/view?id=${encodeURIComponent(p)}`;
    } catch {
      // ใช้หน้าสินค้าปกติ
    }
    return "/products";
  }

  return (
    <ClipForm
      onDone={(notice) => {
        try {
          if (notice) sessionStorage.setItem("clip-notice", notice);
        } catch {
          // ไม่เป็นไร ถ้าเก็บไม่ได้แค่ไม่แสดงข้อความแจ้ง
        }
        router.push(backUrl());
      }}
      onCancel={() => router.push(backUrl())}
    />
  );
}
'@

# ---------- components/products/ProductView.tsx ----------
Write-ProjectFile "components/products/ProductView.tsx" @'
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Camera, ChevronRight, Clapperboard, ExternalLink, Film, Pencil, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/ui/useConfirm";
import EditFootage from "@/components/footage/EditFootage";
import ClipDetail from "@/components/posts/ClipDetail";
import CoverImage from "@/components/posts/CoverImage";
import StatusBadge from "@/components/posts/StatusBadge";
import ProductForm from "@/components/products/ProductForm";
import ProductThumb from "@/components/products/ProductThumb";
import { fetchAds, type Ad } from "@/lib/ads";
import { fetchClips, type Clip } from "@/lib/clips";
import { fetchEquipment, formatBaht, type EquipmentItem } from "@/lib/equipment";
import { FOOTAGE_STATUSES } from "@/config/footage";
import { fetchFootages, formatSize, trashFootage, updateFootage, type Footage } from "@/lib/footage";
import { formatDate, formatDateTime } from "@/lib/format";
import { productStat } from "@/lib/profit";
import { fetchProducts, trashProduct, type Product } from "@/lib/products";
import { fetchSales, type Sale } from "@/lib/sales";

// หน้าสินค้าแบบเต็มหน้า: ข้อมูลสินค้า + คลิปที่ลงงาน + ฟุตเทจ
export default function ProductView() {
  const router = useRouter();
  const { confirm, dialog } = useConfirm();
  const [id, setId] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [ads, setAds] = useState<Ad[]>([]);
  const [footages, setFootages] = useState<Footage[]>([]);
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [clipId, setClipId] = useState<string | null>(null);
  const [editingFootage, setEditingFootage] = useState<Footage | null>(null);
  const [editingProduct, setEditingProduct] = useState(false);

  useEffect(() => {
    try {
      setId(new URLSearchParams(window.location.search).get("id"));
      const saved = sessionStorage.getItem("clip-notice");
      if (saved) {
        setNotice(saved);
        sessionStorage.removeItem("clip-notice");
      }
    } catch {
      // ไม่เป็นไร
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const [p, c, s, a, f, e] = await Promise.all([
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
      setEquipment(e);
      setError("");
    } catch {
      setError("โหลดข้อมูลไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const onChanged = () => load();
    window.addEventListener("uploads-changed", onChanged);
    return () => window.removeEventListener("uploads-changed", onChanged);
  }, [load]);

  const product = products.find((p) => p.id === id);
  const myClips = useMemo(() => clips.filter((c) => c.product_id === id), [clips, id]);
  const myFootages = useMemo(() => footages.filter((f) => f.product_id === id), [footages, id]);
  const linkedEquip = equipment.find((e) => e.product_id === id);
  const stat = useMemo(
    () => (product ? productStat(product, clips, sales, ads) : null),
    [product, clips, sales, ads]
  );
  const byDate = useMemo(() => {
    const map = new Map<string, Footage[]>();
    for (const f of myFootages) map.set(f.shoot_date, [...(map.get(f.shoot_date) ?? []), f]);
    return Array.from(map.entries());
  }, [myFootages]);
  const clipOpen = clips.find((c) => c.id === clipId);

  async function toggleStatus(f: Footage) {
    const next = f.status === FOOTAGE_STATUSES[0] ? FOOTAGE_STATUSES[1] : FOOTAGE_STATUSES[0];
    try {
      await updateFootage(f.id, { status: next });
      load();
    } catch {
      setError("เปลี่ยนสถานะไม่สำเร็จ");
    }
  }

  async function removeFootage(f: Footage) {
    const ok = await confirm({
      title: "ย้ายฟุตเทจนี้ไปถังขยะ?",
      message: `${f.file_name} จะถูกซ่อนจากรายการ (ไฟล์ใน Google Drive ยังอยู่ และกู้คืนได้จากหน้าตั้งค่า)`,
      confirmLabel: "ย้ายไปถังขยะ",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await trashFootage(f.id);
      load();
    } catch {
      setError("ย้ายไปถังขยะไม่สำเร็จ");
    }
  }

  async function removeProduct() {
    if (!product) return;
    const ok = await confirm({
      title: "ย้ายสินค้าไปถังขยะ?",
      message: `${product.name} จะถูกซ่อนจากรายการ คลิปและยอดขายที่เคยผูกไว้ยังอยู่เหมือนเดิม`,
      confirmLabel: "ย้ายไปถังขยะ",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await trashProduct(product.id);
      router.push("/products");
    } catch {
      setError("ย้ายไปถังขยะไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
  }

  if (loading) return <p className="text-sm text-muted">กำลังโหลด...</p>;
  if (!product || !stat) {
    return (
      <div className="space-y-3">
        {error && <p className="text-sm text-red-600">{error}</p>}
        <p className="text-sm text-muted">ไม่พบสินค้านี้ (อาจถูกลบไปแล้ว)</p>
        <Link href="/products" className="text-sm text-accent hover:underline">
          กลับไปหน้าสินค้า
        </Link>
      </div>
    );
  }

  const good = stat.profit >= 0;
  const from = [product.platform, product.brand].filter(Boolean).join(" · ");
  const pill =
    "inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/60 px-3.5 py-2 text-sm text-muted transition hover:text-ink";

  return (
    <div className="space-y-5">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-sm text-emerald-800">{notice}</p>
      )}

      {/* ข้อมูลสินค้า */}
      <section className="rounded-[28px] border border-white/70 bg-white/55 p-5 shadow-glass backdrop-blur-2xl">
        <div className="flex items-start gap-4">
          <ProductThumb src={product.image_url} alt={product.name} className="h-28 w-28 shrink-0 rounded-3xl" />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold leading-snug">{product.name}</h2>
            <dl className="mt-2 space-y-1 text-sm">
              <div className="flex gap-2">
                <dt className="w-20 shrink-0 text-muted">ราคาที่ซื้อ</dt>
                <dd className="font-medium">{formatBaht(product.sample_cost)}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-20 shrink-0 text-muted">ซื้อจาก</dt>
                <dd className="min-w-0 truncate font-medium">{from || "-"}</dd>
              </div>
            </dl>
            {linkedEquip && (
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
                <Camera className="h-3.5 w-3.5" strokeWidth={1.75} />
                ใช้เป็นอุปกรณ์ด้วย
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {product.product_url && (
            <a href={product.product_url} target="_blank" rel="noreferrer" className={pill}>
              <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
              ลิงก์สินค้า
            </a>
          )}
          <button type="button" onClick={() => setEditingProduct(true)} className={pill}>
            <Pencil className="h-4 w-4" strokeWidth={1.75} />
            แก้ไข
          </button>
          <button type="button" onClick={removeProduct} className={pill + " hover:bg-red-50 hover:text-red-600"}>
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
            ลบ
          </button>
        </div>

        <p className="mt-3 text-[11px] text-muted">
          (กำไรสุทธิของสินค้านี้{" "}
          <span className={good ? "text-emerald-600" : "text-red-600"}>
            {good ? "+" : "-"}
            {formatBaht(Math.abs(stat.profit))}
          </span>
          {" "}· ออเดอร์ {stat.orders} · ค่าคอม {formatBaht(stat.commission)})
        </p>
      </section>

      {/* ปุ่มหลัก */}
      <div className="grid grid-cols-2 gap-3">
        <Link
          href={`/posts/new?product=${product.id}`}
          className="flex items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 text-sm font-semibold text-white shadow-[0_8px_24px_-8px_rgb(74_108_240/0.7)] transition hover:opacity-90 active:scale-[0.98]"
        >
          <Clapperboard className="h-4 w-4" strokeWidth={2} />
          ลงคลิป
        </Link>
        <Link
          href={`/products/footage/new?product=${product.id}`}
          className="flex items-center justify-center gap-2 rounded-2xl border border-white/80 bg-white/70 px-4 py-3.5 text-sm font-semibold text-accent transition hover:bg-white active:scale-[0.98]"
        >
          <Film className="h-4 w-4" strokeWidth={2} />
          เพิ่มฟุตเทจ
        </Link>
      </div>

      {/* คลิป */}
      <section>
        <h3 className="mb-3 flex items-center gap-2 text-base font-semibold">
          <Clapperboard className="h-4 w-4 text-accent" strokeWidth={1.75} />
          คลิปที่ลงงาน ({myClips.length})
        </h3>
        {myClips.length === 0 ? (
          <div className="rounded-3xl bg-white/45 px-4 py-8 text-center">
            <p className="text-sm text-muted">ยังไม่มีคลิปของสินค้านี้</p>
            <p className="text-xs text-muted">กด ลงคลิป ด้านบน ระบบเลือกสินค้านี้ให้แล้ว</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {myClips.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setClipId(c.id)}
                  className="flex w-full items-center gap-4 rounded-3xl border border-white/70 bg-white/55 p-3 text-left transition hover:bg-white/80 active:scale-[0.99]"
                >
                  <CoverImage coverId={c.cover_drive_id} alt={c.title} width={240} className="h-[104px] w-[78px] shrink-0 rounded-2xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{c.title}</span>
                    {c.description && <span className="mt-0.5 line-clamp-2 text-xs text-muted">{c.description}</span>}
                    <span className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
                      <CalendarClock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                      <span className="truncate">
                        {c.publish_at ? formatDateTime(c.publish_at) : "ยังไม่กำหนดวันลง"}
                        {c.platforms.length > 0 ? ` · ${c.platforms.join(", ")}` : ""}
                      </span>
                    </span>
                    <span className="mt-2 inline-block">
                      <StatusBadge status={c.status} />
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ฟุตเทจ */}
      <section>
        <h3 className="mb-3 flex items-center gap-2 text-base font-semibold">
          <Film className="h-4 w-4 text-accent" strokeWidth={1.75} />
          ฟุตเทจ ({myFootages.length})
        </h3>
            {myFootages.length === 0 ? (
              <p className="rounded-2xl bg-white/45 px-4 py-6 text-center text-sm text-muted">
                ยังไม่มีฟุตเทจของสินค้านี้ กด เพิ่มฟุตเทจ เพื่ออัปโหลดขึ้น Google Drive
              </p>
            ) : (
              <div className="space-y-4">
                {byDate.map(([date, list]) => (
                  <div key={date}>
                    <p className="mb-2 text-xs font-medium text-muted">
                      {formatDate(date)} · {list.length} ไฟล์
                    </p>
                    <ul className="divide-y divide-white/60 overflow-hidden rounded-2xl bg-white/55">
                      {list.map((f) => (
                        <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{f.file_name}</p>
                            <p className="mt-0.5 text-xs text-muted">
                              {formatSize(f.size)}
                              {f.note ? ` · ${f.note}` : ""}
                            </p>
                            {f.tags.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {f.tags.map((t) => (
                                  <span key={t} className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-medium text-accent">
                                    {t}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleStatus(f)}
                            title="กดเพื่อสลับสถานะ"
                            className={`rounded-full px-3 py-1 text-xs font-medium ${
                              f.status === FOOTAGE_STATUSES[1] ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {f.status}
                          </button>
                          <span className="flex items-center gap-0.5">
                            {f.drive_url && (
                              <a
                                href={f.drive_url}
                                target="_blank"
                                rel="noreferrer"
                                aria-label="เปิดใน Drive"
                                className="rounded-full p-2 text-muted transition hover:bg-white hover:text-ink"
                              >
                                <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
                              </a>
                            )}
                            <button
                              type="button"
                              aria-label="แก้ไข"
                              onClick={() => setEditingFootage(f)}
                              className="rounded-full p-2 text-muted transition hover:bg-white hover:text-ink"
                            >
                              <Pencil className="h-4 w-4" strokeWidth={1.75} />
                            </button>
                            <button
                              type="button"
                              aria-label="ลบ"
                              onClick={() => removeFootage(f)}
                              className="rounded-full p-2 text-muted transition hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                            </button>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
      </section>

      {editingProduct && (
        <ProductForm
          product={product}
          onCancel={() => setEditingProduct(false)}
          onDone={() => {
            setEditingProduct(false);
            load();
          }}
        />
      )}
      {clipOpen && <ClipDetail clip={clipOpen} onClose={() => setClipId(null)} onChanged={load} />}
      {editingFootage && (
        <EditFootage
          footage={editingFootage}
          onCancel={() => setEditingFootage(null)}
          onDone={() => {
            setEditingFootage(null);
            load();
          }}
        />
      )}
      {dialog}
    </div>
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
import { useConfirm } from "@/components/ui/useConfirm";
import ProductForm from "@/components/products/ProductForm";
import ProductThumb from "@/components/products/ProductThumb";
import { fetchAds, type Ad } from "@/lib/ads";
import { fetchClips, type Clip } from "@/lib/clips";
import { fetchFootages, type Footage } from "@/lib/footage";
import { fetchEquipment, formatBaht, type EquipmentItem } from "@/lib/equipment";
import { productStat, type ProductStat } from "@/lib/profit";
import { fetchProducts, trashProduct, type Product } from "@/lib/products";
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
  const { confirm, dialog } = useConfirm();
  const [products, setProducts] = useState<Product[]>([]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [ads, setAds] = useState<Ad[]>([]);
  const [footages, setFootages] = useState<Footage[]>([]);
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<Product | undefined>();

  useEffect(() => {
    // มีข้อมูลที่กรอกค้างไว้ -> เปิดฟอร์มเดิมกลับมา
    if (hasDraft("product-new")) setFormOpen(true);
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


  function openNew() {
    setEditing(undefined);
    setFormOpen(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setFormOpen(true);
  }

  async function handleTrash(product: Product) {
    const ok = await confirm({
      title: "ย้ายสินค้าไปถังขยะ?",
      message: `${product.name} จะถูกซ่อนจากรายการ คลิปและยอดขายที่เคยผูกไว้ยังอยู่เหมือนเดิม`,
      confirmLabel: "ย้ายไปถังขยะ",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await trashProduct(product.id);
      load();
    } catch {
      setError("ย้ายไปถังขยะไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
  }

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
            <Button onClick={openNew}>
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
            <Button onClick={openNew}>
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

      {formOpen && (
        <ProductForm
          key={editing?.id ?? "new"}
          product={editing}
          onCancel={() => setFormOpen(false)}
          onDone={() => {
            setFormOpen(false);
            load();
          }}
        />
      )}
      {dialog}
    </div>
  );
}
'@

# ---------- components/studio/CalendarTab.tsx ----------
Write-ProjectFile "components/studio/CalendarTab.tsx" @'
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, ChevronRight, Video } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import ClipCalendar from "@/components/posts/ClipCalendar";
import ClipDetail from "@/components/posts/ClipDetail";
import CoverImage from "@/components/posts/CoverImage";
import MonthStats from "@/components/posts/MonthStats";
import StatusBadge from "@/components/posts/StatusBadge";
import { formatDateTime } from "@/lib/format";
import type { Clip } from "@/lib/clips";
import type { Product } from "@/lib/products";

type Props = {
  clips: Clip[];
  products: Product[];
  onChanged: () => void;
};

// แท็บปฏิทิน: ดูว่าแต่ละคลิปตั้งลงวันไหน และสถานะเป็นอย่างไร
export default function CalendarTab({ clips, products, onChanged }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [month, setMonth] = useState("");

  const productName = (id: string | null) => products.find((p) => p.id === id)?.name;

  // คลิปที่ตั้งเวลาลงไว้ และยังไม่ได้ลง เรียงจากใกล้สุด
  const scheduled = useMemo(
    () =>
      clips
        .filter((c) => c.publish_at && c.status !== "ลงแล้ว")
        .sort((a, b) => new Date(a.publish_at as string).getTime() - new Date(b.publish_at as string).getTime())
        .slice(0, 8),
    [clips]
  );

  const selected = clips.find((c) => c.id === selectedId);

  if (clips.length === 0) {
    return (
      <EmptyState
        icon={Video}
        title="ยังไม่มีคลิป"
        description="กด เพิ่มคลิป มุมขวาบน หรือเข้าไปที่สินค้าแล้วกด ลงคลิป ปฏิทินจะแสดงวันที่ตั้งลงไว้"
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <MonthStats clips={clips} month={month} onMonthChange={setMonth} />
        <ClipCalendar clips={clips} onOpen={setSelectedId} />
      </div>

      <section className="rounded-[28px] border border-white/70 bg-white/55 p-5 shadow-glass backdrop-blur-2xl">
        <h2 className="text-base font-semibold">คลิปที่ตั้งเวลาลงไว้</h2>
        <p className="mb-4 text-sm text-muted">ยังไม่ลง เรียงจากใกล้ถึงที่สุด</p>
        {scheduled.length === 0 ? (
          <p className="rounded-2xl bg-white/45 px-4 py-6 text-center text-sm text-muted">
            ยังไม่มีคลิปที่ตั้งวันเวลาลงไว้ ตั้งได้ใน ตัวเลือกเพิ่มเติม ตอนเพิ่มคลิป
          </p>
        ) : (
          <ul className="space-y-3">
            {scheduled.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className="flex w-full items-center gap-3 rounded-3xl border border-white/70 bg-white/55 p-3 text-left transition hover:bg-white/80 active:scale-[0.99]"
                >
                  <CoverImage coverId={c.cover_drive_id} alt={c.title} width={160} className="h-[72px] w-[54px] shrink-0 rounded-2xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{c.title}</span>
                    {productName(c.product_id) && (
                      <span className="block truncate text-xs text-muted">{productName(c.product_id)}</span>
                    )}
                    <span className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                      <CalendarClock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                      {formatDateTime(c.publish_at as string)}
                    </span>
                  </span>
                  <StatusBadge status={c.status} />
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <Link href="/products" className="mt-4 inline-flex items-center gap-1 text-sm text-accent hover:underline">
          ดูคลิปแยกตามสินค้า
          <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
        </Link>
      </section>

      {selected && <ClipDetail clip={selected} onClose={() => setSelectedId(null)} onChanged={onChanged} />}
    </div>
  );
}
'@

# ---------- components/studio/StudioWorkspace.tsx ----------
Write-ProjectFile "components/studio/StudioWorkspace.tsx" @'
"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarCheck, CalendarDays, Clapperboard, Lightbulb, ShieldAlert } from "lucide-react";
import Tabs from "@/components/ui/Tabs";
import CalendarTab from "@/components/studio/CalendarTab";
import IdeasTab from "@/components/studio/IdeasTab";
import ShotsTab from "@/components/studio/ShotsTab";
import TodayTab from "@/components/studio/TodayTab";
import WordCheckTab from "@/components/studio/WordCheckTab";
import { fetchClips, type Clip } from "@/lib/clips";
import { fetchProducts, type Product } from "@/lib/products";
import { fetchShots, type Shot } from "@/lib/shots";

type TabKey = "calendar" | "today" | "ideas" | "shots" | "words";

// หน้าคอนเทนต์: วางแผนโพสต์วันนี้ ไอเดีย/สคริปต์ ช็อตถ่ายทำ และตรวจคำเสี่ยง
export default function StudioWorkspace() {
  const [tab, setTab] = useState<TabKey>("calendar");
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
      setShots(await fetchShots());
    } catch {
      setShots([]);
      setError((e) => e || "โหลดช็อตไม่สำเร็จ (ตรวจว่ารัน SQL ของสเต็ป 19 แล้ว)");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const onChanged = () => load();
    window.addEventListener("uploads-changed", onChanged);
    return () => window.removeEventListener("uploads-changed", onChanged);
  }, [load]);

  if (loading) return <p className="text-sm text-muted">กำลังโหลด...</p>;

  return (
    <div className="space-y-5">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Tabs
        tabs={[
          { value: "calendar", label: "ปฏิทิน", icon: <CalendarDays className="h-4 w-4" strokeWidth={1.75} /> },
          { value: "today", label: "วันนี้", icon: <CalendarCheck className="h-4 w-4" strokeWidth={1.75} /> },
          { value: "ideas", label: "ไอเดีย/สคริปต์", icon: <Lightbulb className="h-4 w-4" strokeWidth={1.75} /> },
          { value: "shots", label: "ช็อตถ่ายทำ", icon: <Clapperboard className="h-4 w-4" strokeWidth={1.75} /> },
          { value: "words", label: "ตรวจคำเสี่ยง", icon: <ShieldAlert className="h-4 w-4" strokeWidth={1.75} /> },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "calendar" && <CalendarTab clips={clips} products={products} onChanged={load} />}
      {tab === "today" && <TodayTab clips={clips} onChanged={load} />}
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
  { label: "สินค้า", href: "/products", icon: ShoppingBag },
  { label: "คอนเทนต์", href: "/studio", icon: CalendarDays },
  { label: "อุปกรณ์", href: "/equipment", icon: Camera },
  { label: "โฆษณา", href: "/ads", icon: Megaphone },
  { label: "ยอดขาย", href: "/sales", icon: TrendingUp },
];
'@

# ---------- lib/equipment.ts ----------
Write-ProjectFile "lib/equipment.ts" @'
import { supabase } from "@/lib/supabase";

export type EquipmentItem = {
  id: string;
  name: string;
  category: string;
  price: number;
  purchase_channel: string | null;
  purchase_date: string;
  note: string | null;
  product_url: string | null; // ลิงก์สินค้า (ถ้ามี)
  image_url: string | null; // ภาพอุปกรณ์
  product_id: string | null; // ผูกกับสินค้ารีวิวชิ้นเดียวกัน
  created_at: string;
};

export type NewEquipmentItem = {
  name: string;
  category: string;
  price: number;
  purchase_channel: string | null;
  purchase_date: string;
  note: string | null;
  product_url: string | null;
  image_url: string | null;
  product_id: string | null;
};

export async function fetchEquipment(): Promise<EquipmentItem[]> {
  const { data, error } = await supabase
    .from("equipment_items")
    .select("*")
    .is("deleted_at", null)
    .order("purchase_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    ...(row as EquipmentItem),
    price: Number((row as { price: number }).price),
  }));
}

export async function createEquipment(item: NewEquipmentItem): Promise<void> {
  const { error } = await supabase.from("equipment_items").insert(item);
  if (error) throw error;
}

export async function updateEquipment(
  id: string,
  item: NewEquipmentItem
): Promise<void> {
  const { error } = await supabase
    .from("equipment_items")
    .update(item)
    .eq("id", id);
  if (error) throw error;
}

// ย้ายไปถังขยะ (ไม่ได้ลบจริง)
export async function trashEquipment(id: string): Promise<void> {
  const { error } = await supabase
    .from("equipment_items")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export function formatBaht(value: number): string {
  return `฿${value.toLocaleString("th-TH", { maximumFractionDigits: 2 })}`;
}

// สัดส่วน % ของยอดรวม (ปัดเป็น 1 ตำแหน่ง)
export function shareOf(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 1000) / 10 : 0;
}
'@

Write-Host ""
Write-Host "DONE. Step 29 files are in place (13 files). Now run step29.sql in Supabase SQL Editor." -ForegroundColor Green
