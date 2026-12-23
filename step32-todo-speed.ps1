# Affiliate Hub - Step 32: to-do list/form pages, category colors, special days, faster page switching
# Run this inside the affiliate-hub folder (same level as package.json)

$ErrorActionPreference = "Stop"

if (-not (Test-Path "package.json")) {
  Write-Host "ERROR: package.json not found. Run this script inside the affiliate-hub folder." -ForegroundColor Red
  exit 1
}
if (-not ((Test-Path "lib/productImage.ts") -and (Test-Path "components/products/PullPicker.tsx"))) {
  Write-Host "ERROR: Step 31 not found. Run step31 first." -ForegroundColor Red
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

# ---------- components/posts/ClipCalendar.tsx ----------
Write-ProjectFile "components/posts/ClipCalendar.tsx" @'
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
'@

# ---------- components/posts/DayModal.tsx ----------
Write-ProjectFile "components/posts/DayModal.tsx" @'
"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Clock, Pencil, Plus, Trash2, X } from "lucide-react";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import CoverImage from "@/components/posts/CoverImage";
import StatusBadge from "@/components/posts/StatusBadge";
import type { Clip } from "@/lib/clips";
import { formatDate } from "@/lib/format";
import { specialDaysOn } from "@/lib/specialDays";
import {
  DEFAULT_TODO_CATEGORIES,
  TODO_COLORS,
  createTodo,
  setCategoryColor,
  setTodoDone,
  todoColor,
  todoEnd,
  trashTodo,
  updateTodo,
  type Todo,
} from "@/lib/todos";

type Props = {
  dayKey: string; // YYYY-MM-DD
  dateLabel: string;
  clips: Clip[];
  todos: Todo[]; // To do ที่ครอบคลุมวันนี้
  allTodos: Todo[]; // ทั้งหมด (ไว้ดูหมวดหมู่/สีที่เคยสร้าง)
  onClose: () => void;
  onOpenClip: (id: string) => void;
  onTodosChanged: () => void;
};

const NEW_CAT = "__new__";

const clipTime = (c: Clip) => (c.publish_at ? new Date(c.publish_at).toTimeString().slice(0, 5) : "");

const field =
  "w-full rounded-2xl border border-white/70 bg-white/70 px-4 py-3 text-sm outline-none placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent/10";

function TimeLabel({ time }: { time: string }) {
  return (
    <span className="w-14 shrink-0 text-xs text-muted">
      {time ? (
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3" strokeWidth={1.75} />
          {time}
        </span>
      ) : (
        "ทั้งวัน"
      )}
    </span>
  );
}

// หน้าเต็มจอของวันที่เลือก: ดูตารางวันนี้ (To do + คลิป) กดปุ่มเพิ่มแล้วค่อยเปิดหน้าเพิ่ม/แก้ไข
export default function DayModal({ dayKey, dateLabel, clips, todos, allTodos, onClose, onOpenClip, onTodosChanged }: Props) {
  const [mode, setMode] = useState<"list" | "form">("list");
  const [editing, setEditing] = useState<Todo | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(DEFAULT_TODO_CATEGORIES[0]);
  const [color, setColor] = useState<string>("");
  const [addingCat, setAddingCat] = useState(false);
  const [newCat, setNewCat] = useState("");
  const [time, setTime] = useState("");
  const [untilOn, setUntilOn] = useState(false);
  const [until, setUntil] = useState(dayKey);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (mode === "form") setMode("list");
      else onClose();
    }
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose, mode]);

  const categories = useMemo(() => {
    const used = allTodos.map((t) => t.category).filter((c): c is string => Boolean(c));
    return Array.from(new Set([...DEFAULT_TODO_CATEGORIES, ...used]));
  }, [allTodos]);

  // สีปัจจุบันของหมวด (จาก To do ที่เคยตั้งไว้ ถ้าไม่มีให้ระบบกำหนด)
  const colorOfCategory = (cat: string) =>
    todoColor(allTodos.find((t) => t.category === cat && t.color)?.color, cat).key as string;

  const sortedTodos = useMemo(
    () => [...todos].sort((a, b) => (a.start_time ?? "").localeCompare(b.start_time ?? "")),
    [todos]
  );
  const sortedClips = useMemo(
    () => [...clips].sort((a, b) => clipTime(a).localeCompare(clipTime(b))),
    [clips]
  );
  const specials = specialDaysOn(dayKey);

  function openForm(t?: Todo) {
    setError("");
    setAddingCat(false);
    setNewCat("");
    if (t) {
      setEditing(t);
      setTitle(t.title);
      const cat = t.category ?? DEFAULT_TODO_CATEGORIES[0];
      setCategory(cat);
      setColor(todoColor(t.color, cat).key);
      setTime(t.start_time ?? "");
      setUntilOn(todoEnd(t) !== t.start_date);
      setUntil(todoEnd(t));
    } else {
      setEditing(null);
      setTitle("");
      setCategory(DEFAULT_TODO_CATEGORIES[0]);
      setColor(colorOfCategory(DEFAULT_TODO_CATEGORIES[0]));
      setTime("");
      setUntilOn(false);
      setUntil(dayKey);
    }
    setMode("form");
  }

  function pickCategory(value: string) {
    if (value === NEW_CAT) {
      setAddingCat(true);
      return;
    }
    setCategory(value);
    setColor(colorOfCategory(value));
  }

  function confirmNewCat() {
    const name = newCat.trim();
    if (name) {
      setCategory(name);
      setColor(colorOfCategory(name));
    }
    setNewCat("");
    setAddingCat(false);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError("กรุณาใส่สิ่งที่ต้องทำ");
    const startDate = editing ? editing.start_date : dayKey;
    if (untilOn && until < startDate) return setError("วันที่สิ้นสุดต้องไม่ก่อนวันเริ่ม");
    setSaving(true);
    setError("");
    try {
      const payload = {
        title: title.trim(),
        start_date: startDate,
        end_date: untilOn && until !== startDate ? until : null,
        start_time: time || null,
        category: category || null,
        color: color || null,
      };
      if (editing) await updateTodo(editing.id, payload);
      else await createTodo(payload);
      // เปลี่ยนสีให้ทั้งหมวด (ถ้าเลือกสีใหม่)
      if (category && color && color !== colorOfCategory(category)) await setCategoryColor(category, color);
      onTodosChanged();
      setMode("list");
    } catch {
      setError("บันทึกไม่สำเร็จ (ตรวจว่ารัน SQL ของสเต็ป 30, 31 และ 32 แล้ว)");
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

  const shell = "fixed inset-0 z-50 flex flex-col bg-gradient-to-br from-[#e6e1ff] via-[#e4eeff] to-[#e3fbf1]";
  const headBar = "flex items-center justify-between gap-3 border-b border-white/70 bg-white/50 px-5 py-4 backdrop-blur-2xl md:px-8";
  const catOptions = category && !categories.includes(category) ? [...categories, category] : categories;

  // ---------- หน้าเพิ่ม/แก้ไข To do ----------
  if (mode === "form") {
    return (
      <div role="dialog" aria-modal="true" aria-label={editing ? "แก้ไข To do" : "เพิ่ม To do"} className={shell}>
        <div className={headBar}>
          <button
            type="button"
            onClick={() => setMode("list")}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3.5 py-2 text-sm text-muted transition hover:bg-white hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            กลับ
          </button>
          <h2 className="min-w-0 flex-1 truncate text-base font-semibold">
            {editing ? "แก้ไข To do" : "เพิ่ม To do"} · {dateLabel}
          </h2>
        </div>
        <div className="flex-1 overflow-y-auto">
          <form onSubmit={save} className="mx-auto w-full max-w-2xl space-y-5 px-5 py-6 md:px-8">
            <div className="space-y-5 rounded-[28px] border border-white/70 bg-white/60 p-5 shadow-glass backdrop-blur-2xl">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">สิ่งที่ต้องทำ</span>
                <input
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="เช่น ประชุมทีม / ถ่ายคลิปแผ่นปูโต๊ะ"
                  disabled={saving}
                  className={field}
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <span className="mb-1.5 block text-sm font-medium">หมวดหมู่</span>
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
                      <button type="button" onClick={confirmNewCat} aria-label="ใช้หมวดนี้" className="shrink-0 rounded-2xl bg-accent px-3.5 text-white">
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
                    <Select value={category} onChange={(e) => pickCategory(e.target.value)}>
                      {catOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                      <option value={NEW_CAT}>+ สร้างหมวดหมู่ใหม่</option>
                    </Select>
                  )}
                </div>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">เวลา (ไม่ใส่ก็ได้)</span>
                  <input type="time" value={time} onChange={(e) => setTime(e.target.value)} disabled={saving} className={field} />
                </label>
              </div>

              <div>
                <span className="mb-1.5 block text-sm font-medium">สีของหมวด {category ? `"${category}"` : ""}</span>
                <div className="flex flex-wrap gap-2.5">
                  {TODO_COLORS.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setColor(c.key)}
                      aria-label={c.label}
                      title={c.label}
                      className={`flex h-9 w-9 items-center justify-center rounded-full ${c.bar} transition active:scale-90 ${
                        color === c.key ? "ring-2 ring-offset-2 ring-accent" : ""
                      }`}
                    >
                      {color === c.key && <Check className="h-4 w-4 text-white" strokeWidth={3} />}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted">เปลี่ยนสีแล้ว To do ทุกอันในหมวดนี้เปลี่ยนตาม (ไม่ใช้สีเดียวกับสถานะคลิป)</p>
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
                    min={editing ? editing.start_date : dayKey}
                    onChange={(e) => setUntil(e.target.value)}
                    className="rounded-xl border border-white/70 bg-white/70 px-3 py-2 text-sm outline-none"
                  />
                )}
              </div>
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex justify-end gap-3">
              <Button type="button" variant="secondary" onClick={() => setMode("list")} disabled={saving}>
                ยกเลิก
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "กำลังบันทึก..." : editing ? "บันทึกการแก้ไข" : "เพิ่ม To do"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // ---------- หน้าตารางของวัน ----------
  return (
    <div role="dialog" aria-modal="true" aria-label={dateLabel} className={shell}>
      <div className={headBar}>
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold tracking-tight">{dateLabel}</h2>
          <p className="mt-0.5 text-sm text-muted">
            To do {todos.length} · คลิปที่ตั้งลง {clips.length}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button onClick={() => openForm()}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            เพิ่ม To do
          </Button>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="rounded-full bg-white/70 p-2.5 text-muted transition hover:bg-white hover:text-ink"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-6 px-5 py-6 md:px-8">
          {error && <p className="text-sm text-red-600">{error}</p>}

          {specials.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {specials.map((s) => (
                <span
                  key={s.name}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                    s.kind === "holiday" ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-700"
                  }`}
                >
                  {s.kind === "holiday" ? "วันสำคัญ" : "วันขายใหญ่"} · {s.name}
                </span>
              ))}
            </div>
          )}

          <section>
            <h3 className="mb-3 text-sm font-semibold text-muted">ตารางวันนี้ (To do)</h3>
            {sortedTodos.length === 0 ? (
              <p className="rounded-3xl bg-white/50 px-4 py-6 text-center text-sm text-muted">ยังไม่มี</p>
            ) : (
              <ul className="space-y-2.5">
                {sortedTodos.map((t) => {
                  const col = todoColor(t.color, t.category);
                  return (
                    <li
                      key={t.id}
                      className="flex items-center gap-3 rounded-3xl border border-white/70 bg-white/60 py-3 pl-3 pr-3 shadow-glass backdrop-blur-2xl"
                    >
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
                      <TimeLabel time={t.start_time ?? ""} />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm ${t.done ? "text-muted line-through" : "font-medium"}`}>{t.title}</span>
                        {todoEnd(t) !== t.start_date && (
                          <span className="block text-xs text-muted">
                            {formatDate(t.start_date)} ถึง {formatDate(todoEnd(t))}
                          </span>
                        )}
                      </span>
                      {t.category && (
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${col.chip}`}>{t.category}</span>
                      )}
                      <button
                        type="button"
                        onClick={() => openForm(t)}
                        aria-label="แก้ไข"
                        className="shrink-0 rounded-full p-1.5 text-muted transition hover:bg-white hover:text-ink"
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(t)}
                        aria-label="ลบ"
                        className="shrink-0 rounded-full p-1.5 text-muted transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section>
            <h3 className="mb-3 text-sm font-semibold text-muted">คลิปที่ตั้งลงวันนี้</h3>
            {sortedClips.length === 0 ? (
              <p className="rounded-3xl bg-white/50 px-4 py-6 text-center text-sm text-muted">ยังไม่มี</p>
            ) : (
              <ul className="space-y-2.5">
                {sortedClips.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => onOpenClip(c.id)}
                      className="flex w-full items-center gap-3 rounded-3xl border border-white/70 bg-white/60 px-3 py-3 text-left shadow-glass backdrop-blur-2xl transition hover:bg-white/80"
                    >
                      <TimeLabel time={clipTime(c)} />
                      <CoverImage coverId={c.cover_drive_id} alt={c.title} width={120} className="h-14 w-10 shrink-0 rounded-xl" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{c.title}</span>
                        <span className="block truncate text-xs text-muted">{c.platforms.length > 0 ? c.platforms.join(", ") : "ลงคลิป"}</span>
                      </span>
                      <StatusBadge status={c.status} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
'@

# ---------- lib/fetchCache.ts ----------
Write-ProjectFile "lib/fetchCache.ts" @'
// เร่งความเร็วการเปลี่ยนหน้า: จำผลการดึงข้อมูลจากฐานข้อมูลไว้ชั่วครู่ (30 วินาที)
// กดไปหน้าอื่นแล้วกลับมาจึงขึ้นทันที และทุกครั้งที่มีการเพิ่ม/แก้/ลบข้อมูล ระบบล้างค่าที่จำไว้ให้เอง
// ไฟล์นี้ต้องถูกโหลดก่อนสร้างตัวเชื่อม Supabase (lib/supabase.ts import ไว้บรรทัดแรก)

type Entry = { status: number; statusText: string; headers: [string, string][]; body: string; time: number };

const TTL = 30_000;

if (typeof window !== "undefined") {
  const w = window as unknown as { __fetchCacheInstalled?: boolean };
  if (!w.__fetchCacheInstalled) {
    w.__fetchCacheInstalled = true;
    const original = window.fetch.bind(window);
    const store = new Map<string, Entry>();
    const inflight = new Map<string, Promise<Entry | null>>();
    let version = 0;

    const toResponse = (e: Entry) =>
      new Response(e.body, { status: e.status, statusText: e.statusText, headers: e.headers });

    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (!url.includes("/rest/v1/")) return original(input, init);

      const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
      if (method !== "GET") {
        version++;
        store.clear();
        inflight.clear();
        return original(input, init);
      }

      const h = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      const key = [url, h.get("authorization"), h.get("accept"), h.get("prefer"), h.get("range")].join("|");

      const hit = store.get(key);
      if (hit && Date.now() - hit.time < TTL) return toResponse(hit);

      let pending = inflight.get(key);
      if (!pending) {
        const startVersion = version;
        pending = original(input, init)
          .then(async (res) => {
            if (res.status !== 200) return null;
            const entry: Entry = {
              status: res.status,
              statusText: res.statusText,
              headers: Array.from(res.headers.entries()),
              body: await res.text(),
              time: Date.now(),
            };
            if (startVersion === version) store.set(key, entry);
            return entry;
          })
          .finally(() => inflight.delete(key));
        inflight.set(key, pending);
      }
      const entry = await pending;
      // ตอบไม่สำเร็จ (ไม่ใช่ 200) ให้ดึงใหม่ตรงๆ เพื่อได้ข้อความผิดพลาดจริง
      return entry ? toResponse(entry) : original(input, init);
    };
  }
}

export {};
'@

# ---------- lib/specialDays.ts ----------
Write-ProjectFile "lib/specialDays.ts" @'
// วันสำคัญที่แสดงในปฏิทินคอนเทนต์ (ช่วยวางแผนว่าวันไหนควรลงคลิป)
//  - holiday = วันหยุด/วันสำคัญของไทย (ตัวเลขวันที่เป็นสีแดง)
//  - sale    = วันขายใหญ่/แคมเปญที่คนซื้อของเยอะ (ตัวเลขวันที่เป็นสีส้ม)
// หมายเหตุ: วันแคมเปญเป็นช่วงที่ร้านค้าออนไลน์นิยมจัดโปรโดยทั่วไป ไม่ใช่ตารางทางการของ Shopee/TikTok
// วันทางพุทธที่เปลี่ยนทุกปีต้องเพิ่มเองในตาราง LUNAR_DAYS ด้านล่างเมื่อขึ้นปีใหม่

export type SpecialDay = { name: string; kind: "holiday" | "sale" };

const FIXED_HOLIDAYS: Record<string, string> = {
  "01-01": "วันขึ้นปีใหม่",
  "04-06": "วันจักรี",
  "04-13": "วันสงกรานต์",
  "04-14": "วันสงกรานต์",
  "04-15": "วันสงกรานต์",
  "05-01": "วันแรงงาน",
  "05-04": "วันฉัตรมงคล",
  "06-03": "วันเฉลิมฯ สมเด็จพระราชินี",
  "07-28": "วันเฉลิมฯ ร.10",
  "08-12": "วันแม่แห่งชาติ",
  "10-13": "วันนวมินทรมหาราช",
  "10-23": "วันปิยมหาราช",
  "12-05": "วันพ่อแห่งชาติ",
  "12-10": "วันรัฐธรรมนูญ",
  "12-31": "วันสิ้นปี",
};

// วันตามปฏิทินจันทรคติ (ระบุเป็นรายปี)
const LUNAR_DAYS: Record<string, string> = {
  "2027-02-21": "วันมาฆบูชา",
  "2027-05-20": "วันวิสาขบูชา",
  "2027-07-19": "วันอาสาฬหบูชา",
  "2027-07-20": "วันเข้าพรรษา",
};

const FIXED_EVENTS: Record<string, string> = {
  "02-14": "วาเลนไทน์",
  "12-25": "คริสต์มาส",
};

const pad = (n: number) => String(n).padStart(2, "0");

// วันศุกร์ที่ 4 ของเดือนพฤศจิกายน
function blackFriday(year: number): string {
  const first = new Date(year, 10, 1).getDay(); // 0=อาทิตย์
  const firstFriday = 1 + ((5 - first + 7) % 7);
  return `${year}-11-${pad(firstFriday + 21)}`;
}

export function specialDaysOn(dayKey: string): SpecialDay[] {
  const [y, m, d] = dayKey.split("-").map(Number);
  const md = `${pad(m)}-${pad(d)}`;
  const out: SpecialDay[] = [];

  if (FIXED_HOLIDAYS[md]) out.push({ name: FIXED_HOLIDAYS[md], kind: "holiday" });
  if (LUNAR_DAYS[dayKey]) out.push({ name: LUNAR_DAYS[dayKey], kind: "holiday" });

  if (m === d) out.push({ name: m === 11 || m === 12 ? `แคมเปญใหญ่ ${m}.${m}` : `แคมเปญเลขคู่ ${m}.${m}`, kind: "sale" });
  if (d === 25) out.push({ name: "วันเงินเดือนออก (25)", kind: "sale" });
  if (dayKey === blackFriday(y)) out.push({ name: "แบล็กฟรายเดย์", kind: "sale" });
  if (FIXED_EVENTS[md]) out.push({ name: FIXED_EVENTS[md], kind: "sale" });

  return out;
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
  color: string | null; // สีของหมวดหมู่ (คีย์ใน TODO_COLORS)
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

// สีหมวดหมู่ เลือกโทนที่ไม่ซ้ำกับสีสถานะคลิป (เทา เหลือง น้ำเงิน เขียว)
export const TODO_COLORS = [
  { key: "rose", label: "แดงกุหลาบ", chip: "bg-rose-100 text-rose-700", bar: "bg-rose-400" },
  { key: "fuchsia", label: "ชมพูบานเย็น", chip: "bg-fuchsia-100 text-fuchsia-700", bar: "bg-fuchsia-400" },
  { key: "violet", label: "ม่วง", chip: "bg-violet-100 text-violet-700", bar: "bg-violet-400" },
  { key: "cyan", label: "ฟ้าน้ำทะเล", chip: "bg-cyan-100 text-cyan-700", bar: "bg-cyan-400" },
  { key: "stone", label: "น้ำตาล", chip: "bg-stone-200 text-stone-700", bar: "bg-stone-500" },
  { key: "slate", label: "เทาเข้ม", chip: "bg-slate-200 text-slate-800", bar: "bg-slate-700" },
] as const;

// สีของ To do: ใช้สีที่เลือกไว้ ถ้ายังไม่เลือกให้ระบบกำหนดจากชื่อหมวด (เหมือนกันทุกครั้ง)
export function todoColor(key: string | null | undefined, category: string | null | undefined) {
  const found = TODO_COLORS.find((c) => c.key === key);
  if (found) return found;
  let h = 0;
  for (const ch of category ?? "") h = (h * 31 + ch.charCodeAt(0)) % 997;
  return TODO_COLORS[h % TODO_COLORS.length];
}

export type NewTodo = {
  title: string;
  start_date: string;
  end_date: string | null;
  start_time: string | null;
  category: string | null;
  color: string | null;
};

export async function createTodo(t: NewTodo): Promise<void> {
  const { error } = await supabase.from("todos").insert({ ...t, done: false });
  if (error) throw error;
}

export async function updateTodo(id: string, patch: NewTodo): Promise<void> {
  const { error } = await supabase.from("todos").update(patch).eq("id", id);
  if (error) throw error;
}

// เปลี่ยนสีให้ทั้งหมวด (ทุก To do ที่อยู่ในหมวดนี้)
export async function setCategoryColor(category: string, color: string): Promise<void> {
  const { error } = await supabase.from("todos").update({ color }).eq("category", category);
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

# ---- เปิดใช้ตัวช่วยจำข้อมูลชั่วคราว (เร่งความเร็วเวลาเปลี่ยนหน้า) ----
$sbPath = "lib/supabase.ts"
if (Test-Path $sbPath) {
  $full = (Resolve-Path $sbPath).Path
  $text = [System.IO.File]::ReadAllText($full)
  if ($text -match "fetchCache") {
    Write-Host "lib/supabase.ts already uses fetchCache (skipped)" -ForegroundColor Yellow
  } else {
    $importLine = 'import "@/lib/fetchCache";'
    if ($text -match '^\s*(\"use client\"|''use client''|\"use server\"|''use server'');?\s*\r?\n') {
      $new = [regex]::Replace($text, '^(\s*(\"use client\"|''use client'');?[ \t]*\r?\n)', ('$1' + $importLine + "`n"), 1)
    } else {
      $new = $importLine + "`n" + $text
    }
    [System.IO.File]::WriteAllText($full, $new, (New-Object System.Text.UTF8Encoding($false)))
    Write-Host "updated lib/supabase.ts (added fetchCache import)" -ForegroundColor Green
  }
} else {
  Write-Host "WARNING: lib/supabase.ts not found, speed-up cache not enabled" -ForegroundColor Yellow
}

Write-Host "DONE. Step 32 files are in place. Now run step32.sql in Supabase SQL Editor." -ForegroundColor Green
