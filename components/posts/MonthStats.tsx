"use client";

import { useMemo } from "react";
import { Clock, Scissors, Send } from "lucide-react";
import type { ReactNode } from "react";
import SectionCard from "@/components/ui/SectionCard";
import type { Clip } from "@/lib/clips";
import {
  buildMonthStats,
  currentMonthKey,
  editMonthKey,
  monthLabel,
} from "@/lib/clipStats";

type Props = {
  clips: Clip[];
  month: string; // "" = ทุกเดือน
  onMonthChange: (month: string) => void;
};

function Tile({
  label,
  value,
  icon,
  bg,
  fg,
}: {
  label: string;
  value: number;
  icon: ReactNode;
  bg: string;
  fg: string;
}) {
  return (
    <div
      className="rounded-[28px] border border-white/70 p-4 shadow-glass backdrop-blur-2xl lg:flex lg:items-center lg:gap-4 lg:p-5"
      style={{ backgroundColor: bg }}
    >
      <span
        className="flex h-10 w-10 items-center justify-center rounded-full bg-white/80"
        style={{ color: fg }}
      >
        {icon}
      </span>
      <div className="mt-3 text-3xl font-semibold tracking-tight lg:mt-0 lg:min-w-12">{value}</div>
      <div className="mt-1 text-sm text-muted lg:mt-0">{label}</div>
    </div>
  );
}

// แท็บ "สรุปรายเดือน": เลือกเดือน ดูตัวเลข ตารางทุกเดือน และสถานะ
export default function MonthStats({
  clips,
  month,
  onMonthChange,
}: Props) {
  const stats = useMemo(() => buildMonthStats(clips), [clips]);

  const months = useMemo(() => {
    const keys = new Set(stats.map((s) => s.key));
    keys.add(currentMonthKey());
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [stats]);

  const scoped = month
    ? clips.filter((c) => editMonthKey(c) === month)
    : clips;

  const picked = month ? stats.find((s) => s.key === month) : undefined;
  const edited = month
    ? (picked?.edited ?? 0)
    : stats.reduce((sum, s) => sum + s.edited, 0);
  const published = month
    ? (picked?.published ?? 0)
    : stats.reduce((sum, s) => sum + s.published, 0);
  const waiting = scoped.filter((c) => c.status === "พร้อมลง").length;

  const chip = (active: boolean) =>
    `shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition ${
      active
        ? "border-accent bg-accent-soft font-medium text-accent"
        : "border-line bg-surface text-muted hover:text-ink"
    }`;

  return (
    <div className="space-y-5">
      <SectionCard
        title="สรุปรายเดือน"
        description={month ? monthLabel(month) : "รวมทุกเดือน (แตะเดือนเพื่อดูเฉพาะเดือนนั้น)"}
      >
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0">
          <button
            type="button"
            className={chip(month === "")}
            onClick={() => onMonthChange("")}
          >
            ทุกเดือน
          </button>
          {months.map((key) => (
            <button
              key={key}
              type="button"
              className={chip(month === key)}
              onClick={() => onMonthChange(key)}
            >
              {monthLabel(key)}
            </button>
          ))}
        </div>
      </SectionCard>

      <div className="grid grid-cols-3 gap-3 lg:grid-cols-1">
        <Tile
          label="คลิปที่ตัด"
          value={edited}
          icon={<Scissors className="h-4 w-4" strokeWidth={1.75} />}
          bg="rgb(199 210 254 / 0.55)"
          fg="#4b4ec0"
        />
        <Tile
          label="คลิปที่ลงแล้ว"
          value={published}
          icon={<Send className="h-4 w-4" strokeWidth={1.75} />}
          bg="rgb(167 243 208 / 0.5)"
          fg="#23745f"
        />
        <Tile
          label="พร้อมลง รอโพสต์"
          value={waiting}
          icon={<Clock className="h-4 w-4" strokeWidth={1.75} />}
          bg="rgb(254 215 170 / 0.5)"
          fg="#9a5522"
        />
      </div>

    </div>
  );
}