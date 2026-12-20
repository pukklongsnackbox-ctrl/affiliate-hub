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