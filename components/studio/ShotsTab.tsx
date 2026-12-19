"use client";

import { useMemo, useState } from "react";
import { Check, Clapperboard, Plus, Star, Trash2, TriangleAlert } from "lucide-react";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Field from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import { useConfirm } from "@/components/ui/useConfirm";
import type { Clip } from "@/lib/clips";
import {
  MAX_CLIPS_PER_SHOT,
  createShot,
  shotUsage,
  trashShot,
  updateShot,
  type Shot,
} from "@/lib/shots";

type Props = { shots: Shot[]; clips: Clip[]; onChanged: () => void };

export default function ShotsTab({ shots, clips, onChanged }: Props) {
  const { confirm, dialog } = useConfirm();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [zone, setZone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const usage = useMemo(() => shotUsage(clips), [clips]);
  const hooks = useMemo(() => new Set(clips.map((c) => c.hook_shot_id).filter(Boolean) as string[]), [clips]);
  const zones = useMemo(
    () => Array.from(new Set(shots.map((s) => s.zone).filter(Boolean) as string[])),
    [shots]
  );
  const grouped = useMemo(() => {
    const map = new Map<string, Shot[]>();
    for (const s of shots) {
      const k = s.zone || "ไม่ระบุโซน";
      map.set(k, [...(map.get(k) ?? []), s]);
    }
    return Array.from(map.entries());
  }, [shots]);

  const doneCount = shots.filter((s) => s.done).length;
  const pct = shots.length ? Math.round((doneCount / shots.length) * 100) : 0;

  async function add() {
    if (!name.trim()) {
      setError("กรุณาใส่ชื่อช็อต");
      return;
    }
    setBusy(true);
    try {
      await createShot(name.trim(), zone.trim() || null);
      setName("");
      setZone("");
      setOpen(false);
      setError("");
      onChanged();
    } catch {
      setError("เพิ่มไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(s: Shot) {
    try {
      await updateShot(s.id, { done: !s.done });
      onChanged();
    } catch {
      setError("บันทึกไม่สำเร็จ");
    }
  }

  async function remove(s: Shot) {
    const ok = await confirm({
      title: "ย้ายช็อตนี้ไปถังขยะ?",
      message: `ช็อต ${s.n}. ${s.name} จะถูกซ่อนจากรายการ กู้คืนได้จากหน้าตั้งค่า`,
      confirmLabel: "ย้ายไปถังขยะ",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await trashShot(s.id);
      onChanged();
    } catch {
      setError("ย้ายไปถังขยะไม่สำเร็จ");
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-[28px] border border-white/70 bg-white/50 p-5 shadow-glass backdrop-blur-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">รายการช็อตถ่ายทำ</p>
            <p className="text-xs text-muted">
              ถ่ายแล้ว {doneCount} จาก {shots.length} ช็อต · ช็อตเดียวใช้ได้ไม่เกิน {MAX_CLIPS_PER_SHOT} คลิป
            </p>
          </div>
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            เพิ่มช็อต
          </Button>
        </div>
        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/80">
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}

      {shots.length === 0 ? (
        <EmptyState
          icon={Clapperboard}
          title="ยังไม่มีช็อตถ่ายทำ"
          description="จดช็อตที่ต้องถ่ายไว้ล่วงหน้า แล้วติ๊กเมื่อถ่ายแล้ว ตอนเพิ่มคลิปเลือกช็อตที่ใช้ได้เลย"
        />
      ) : (
        grouped.map(([zoneName, list]) => (
          <section
            key={zoneName}
            className="rounded-[28px] border border-white/70 bg-white/45 p-4 shadow-glass backdrop-blur-2xl"
          >
            <h3 className="mb-3 text-sm font-semibold text-muted">
              {zoneName} ({list.filter((s) => s.done).length}/{list.length})
            </h3>
            <ul className="divide-y divide-white/60 overflow-hidden rounded-2xl bg-white/50">
              {list.map((s) => {
                const used = usage.get(s.id) ?? 0;
                return (
                  <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                    <button
                      type="button"
                      aria-label={s.done ? "ยกเลิกถ่ายแล้ว" : "ติ๊กว่าถ่ายแล้ว"}
                      onClick={() => toggle(s)}
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                        s.done ? "border-accent bg-accent text-white" : "border-line bg-white/70"
                      }`}
                    >
                      {s.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-medium ${s.done ? "text-muted line-through" : ""}`}>
                        {s.n}. {s.name}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted">
                        <span>ใช้ใน {used} คลิป</span>
                        {hooks.has(s.id) && (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <Star className="h-3 w-3" strokeWidth={2} /> เคยใช้เป็นฮุก
                          </span>
                        )}
                        {used >= MAX_CLIPS_PER_SHOT && (
                          <span className="inline-flex items-center gap-1 text-red-600">
                            <TriangleAlert className="h-3 w-3" strokeWidth={2} /> ครบ {MAX_CLIPS_PER_SHOT} คลิปแล้ว
                          </span>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="ลบช็อต"
                      onClick={() => remove(s)}
                      className="rounded-full p-2 text-muted transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      {open && (
        <Modal title="เพิ่มช็อตถ่ายทำ" onClose={() => setOpen(false)}>
          <div className="space-y-4">
            <Field label="ชื่อช็อต">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="เช่น โคลสอัพเนื้อครีมบนหลังมือ" />
            </Field>
            <Field label="โซน / สถานที่ถ่าย" hint="เช่น ห้องนอน ห้องน้ำ โต๊ะทำงาน (พิมพ์ใหม่ได้ หรือเลือกจากที่เคยใช้)">
              <Input value={zone} onChange={(e) => setZone(e.target.value)} list="zone-list" placeholder="ไม่ใส่ก็ได้" />
              <datalist id="zone-list">
                {zones.map((z) => (
                  <option key={z} value={z} />
                ))}
              </datalist>
            </Field>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
                ยกเลิก
              </Button>
              <Button onClick={add} disabled={busy}>
                {busy ? "กำลังบันทึก..." : "เพิ่มช็อต"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {dialog}
    </div>
  );
}