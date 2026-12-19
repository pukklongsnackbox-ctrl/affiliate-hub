"use client";

import { useMemo, useState } from "react";
import { CalendarCheck, Check, CircleAlert, Plus } from "lucide-react";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import CoverImage from "@/components/posts/CoverImage";
import EmptyState from "@/components/ui/EmptyState";
import Modal from "@/components/ui/Modal";
import { findBannedWords } from "@/lib/bannedWords";
import { setClipPublishAt, updateClipStatus, type Clip } from "@/lib/clips";

type Props = { clips: Clip[]; onChanged: () => void };

const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA");

function checks(c: Clip) {
  const banned = findBannedWords(`${c.caption ?? ""} ${c.hashtags ?? ""}`);
  return [
    { label: "มีปก", ok: Boolean(c.cover_drive_id) },
    { label: "มีไฟล์คลิป", ok: Boolean(c.video_drive_id) },
    { label: "มีแคปชั่น", ok: Boolean(c.caption?.trim()) },
    { label: "มีแฮชแท็ก", ok: Boolean(c.hashtags?.trim()) },
    { label: "เลือกแพลตฟอร์ม", ok: c.platforms.length > 0 },
    { label: banned.length ? `มีคำเสี่ยง: ${banned.join(", ")}` : "ไม่มีคำเสี่ยง", ok: banned.length === 0 },
  ];
}

// เช็กลิสต์ "วันนี้ต้องลงอะไร": คลิปที่กำหนดลงวันนี้ (หรือเลยกำหนด) + เลือกเพิ่มเองได้
export default function TodayTab({ clips, onChanged }: Props) {
  const today = new Date().toLocaleDateString("en-CA");
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState("");

  const queue = useMemo(
    () =>
      clips.filter(
        (c) => c.status !== "ลงแล้ว" && c.status !== "ไอเดีย" && c.publish_at && dayKey(c.publish_at) <= today
      ),
    [clips, today]
  );
  const postedToday = clips.filter(
    (c) => c.status === "ลงแล้ว" && c.publish_at && dayKey(c.publish_at) === today
  );
  const candidates = clips.filter(
    (c) => (c.status === "พร้อมลง" || c.status === "ตัดแล้ว") && !queue.includes(c)
  );
  const total = queue.length + postedToday.length;

  async function markPosted(c: Clip) {
    try {
      await updateClipStatus(c.id, "ลงแล้ว");
      onChanged();
    } catch {
      setError("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
  }

  async function addToday(c: Clip) {
    try {
      const d = new Date();
      d.setHours(12, 0, 0, 0);
      await setClipPublishAt(c.id, d.toISOString());
      onChanged();
    } catch {
      setError("เพิ่มไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-[28px] border border-white/70 bg-white/50 p-5 shadow-glass backdrop-blur-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">วันนี้ลงแล้ว {postedToday.length} จาก {total} คลิป</p>
            <p className="text-xs text-muted">ติ๊ก "ลงแล้ว" เมื่อโพสต์เสร็จ สถานะคลิปจะเปลี่ยนให้เอง</p>
          </div>
          <Button variant="secondary" onClick={() => setPicking(true)}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            เพิ่มคลิปที่จะลงวันนี้
          </Button>
        </div>
        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/80">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all"
            style={{ width: `${total ? (postedToday.length / total) * 100 : 0}%` }}
          />
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}

      {queue.length === 0 && postedToday.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="วันนี้ยังไม่มีคลิปที่ต้องลง"
          description="กด เพิ่มคลิปที่จะลงวันนี้ เพื่อเลือกคลิปที่พร้อมลง หรือกำหนดวันลงที่ตอนเพิ่มคลิป"
        />
      ) : (
        <ul className="space-y-4">
          {queue.map((c) => {
            const list = checks(c);
            const bad = list.filter((x) => !x.ok).length;
            const overdue = c.publish_at ? dayKey(c.publish_at) < today : false;
            return (
              <li key={c.id} className="rounded-[28px] border border-white/70 bg-white/55 p-4 shadow-glass backdrop-blur-2xl">
                <div className="flex gap-4">
                  <CoverImage coverId={c.cover_drive_id} alt={c.title} width={300} className="h-28 w-[63px] shrink-0 rounded-2xl" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{c.title}</p>
                    {c.description && <p className="truncate text-xs text-muted">{c.description}</p>}
                    <p className="mt-1 text-xs text-muted">
                      {c.platforms.join(", ") || "ยังไม่เลือกแพลตฟอร์ม"}
                      {overdue && <span className="ml-2 text-red-600">เลยกำหนดลง</span>}
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {list.map((x) => (
                        <li
                          key={x.label}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] ${
                            x.ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {x.ok ? <Check className="h-3 w-3" strokeWidth={2.5} /> : <CircleAlert className="h-3 w-3" strokeWidth={2} />}
                          {x.label}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {c.caption && <CopyButton text={c.caption} label="คัดลอกแคปชั่น" />}
                  {c.hashtags && <CopyButton text={c.hashtags} label="คัดลอกแฮชแท็ก" />}
                  <span className="flex-1" />
                  {bad > 0 && <span className="text-xs text-amber-700">ยังไม่พร้อม {bad} รายการ</span>}
                  <Button onClick={() => markPosted(c)}>
                    <Check className="h-4 w-4" strokeWidth={2.5} />
                    ลงแล้ว
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {postedToday.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold text-muted">ลงแล้ววันนี้</h3>
          <ul className="divide-y divide-white/60 overflow-hidden rounded-[28px] border border-white/70 bg-white/45 shadow-glass backdrop-blur-2xl">
            {postedToday.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <Check className="h-4 w-4 text-emerald-500" strokeWidth={2.5} />
                <span className="min-w-0 flex-1 truncate">{c.title}{c.description ? ` · ${c.description}` : ""}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {picking && (
        <Modal title="เลือกคลิปที่จะลงวันนี้" description="คลิปที่ตัดแล้วหรือพร้อมลง" onClose={() => setPicking(false)}>
          {candidates.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">ไม่มีคลิปที่พร้อมลง</p>
          ) : (
            <ul className="space-y-2">
              {candidates.map((c) => (
                <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/55 p-3">
                  <CoverImage coverId={c.cover_drive_id} alt={c.title} width={160} className="h-14 w-[32px] shrink-0 rounded-xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{c.title}</span>
                    {c.description && <span className="block truncate text-xs text-muted">{c.description}</span>}
                  </span>
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      await addToday(c);
                    }}
                  >
                    เพิ่ม
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
    </div>
  );
}