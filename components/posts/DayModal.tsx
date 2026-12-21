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