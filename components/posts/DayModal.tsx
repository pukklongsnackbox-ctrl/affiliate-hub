"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Clock, Pencil, Plus, Trash2, X } from "lucide-react";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import CoverImage from "@/components/posts/CoverImage";
import StatusBadge from "@/components/posts/StatusBadge";
import { useConfirm } from "@/components/ui/useConfirm";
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
  const { confirm, dialog } = useConfirm();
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
    if (editing) {
      const ok = await confirm({
        title: "บันทึกการแก้ไข?",
        message: `To do "${editing.title}" จะถูกเปลี่ยนตามที่คุณแก้ไข`,
        confirmLabel: "บันทึก",
      });
      if (!ok) return;
    }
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
    const ok = await confirm({
      title: "ลบ To do นี้?",
      message: `"${t.title}" จะถูกลบออกจากปฏิทิน`,
      confirmLabel: "ลบ",
      tone: "danger",
    });
    if (!ok) return;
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
        {dialog}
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
      {dialog}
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