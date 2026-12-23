"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import SectionCard from "@/components/ui/SectionCard";
import DayModal from "@/components/posts/DayModal";
import type { Clip } from "@/lib/clips";
import { specialDaysOn } from "@/lib/specialDays";
import { todoColor, todoCoversDay, type Todo } from "@/lib/todos";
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
            const specials = specialDaysOn(k);
            const holiday = specials.find((s) => s.kind === "holiday");
            const sale = specials.find((s) => s.kind === "sale");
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
                    k === todayKey
                      ? "bg-accent font-semibold text-white"
                      : holiday
                        ? "font-semibold text-red-500"
                        : sale
                          ? "font-semibold text-orange-500"
                          : ""
                  }`}
                >
                  {d}
                </span>
                {(holiday || sale) && (
                  <span
                    className={`hidden w-full truncate text-[9px] leading-tight md:block ${holiday ? "text-red-500" : "text-orange-500"}`}
                  >
                    {(holiday ?? sale)?.name}
                  </span>
                )}
                {(list.length > 0 || dayTodos.length > 0) && (
                  <span className="flex flex-wrap justify-center gap-0.5">
                    {dayTodos.slice(0, 3).map((t) => (
                      <span
                        key={t.id}
                        className={`h-1.5 w-3 rounded-full ${todoColor(t.color, t.category).bar} ${t.done ? "opacity-30" : ""}`}
                      />
                    ))}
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
            <span className="h-1.5 w-3 rounded-full bg-rose-400" />
            To do (สีตามหมวด)
          </span>
          <span className="font-semibold text-red-500">วันที่สีแดง = วันสำคัญ/วันหยุด</span>
          <span className="font-semibold text-orange-500">สีส้ม = วันขายใหญ่</span>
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