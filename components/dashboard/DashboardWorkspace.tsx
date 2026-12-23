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