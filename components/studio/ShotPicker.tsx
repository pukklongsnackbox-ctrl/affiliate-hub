"use client";

import { TriangleAlert } from "lucide-react";
import Field from "@/components/ui/Field";
import Select from "@/components/ui/Select";
import { MAX_CLIPS_PER_SHOT, type Shot } from "@/lib/shots";

type Props = {
  shots: Shot[];
  usage: Map<string, number>; // จำนวนคลิปอื่นที่ใช้ช็อตนี้แล้ว
  selected: string[];
  hook: string;
  onChange: (selected: string[], hook: string) => void;
  disabled?: boolean;
};

// เลือกช็อตที่ใช้ในคลิป + ช็อตเปิด (ฮุก) พร้อมเตือนถ้าช็อตเดียวใช้ซ้ำเกินกำหนด
export default function ShotPicker({ shots, usage, selected, hook, onChange, disabled }: Props) {
  if (shots.length === 0) {
    return (
      <p className="text-xs text-muted">
        ยังไม่มีช็อตถ่ายทำ เพิ่มได้ที่หน้า คอนเทนต์ แท็บ ช็อตถ่ายทำ
      </p>
    );
  }

  function toggle(id: string) {
    const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
    onChange(next, next.includes(hook) ? hook : "");
  }

  const overused = selected.filter((id) => (usage.get(id) ?? 0) >= MAX_CLIPS_PER_SHOT);

  return (
    <div className="space-y-4">
      <div>
        <span className="mb-1.5 block text-sm font-medium">ช็อตที่ใช้ในคลิปนี้</span>
        <div className="flex flex-wrap gap-2">
          {shots.map((s) => {
            const on = selected.includes(s.id);
            const used = usage.get(s.id) ?? 0;
            return (
              <button
                key={s.id}
                type="button"
                disabled={disabled}
                onClick={() => toggle(s.id)}
                className={`rounded-full border px-3 py-1.5 text-xs transition ${
                  on
                    ? "border-accent bg-accent-soft font-medium text-accent"
                    : "border-white/70 bg-white/50 text-muted hover:text-ink"
                }`}
              >
                {s.n}. {s.name}
                {used > 0 && <span className="ml-1 opacity-70">(ใช้แล้ว {used})</span>}
              </button>
            );
          })}
        </div>
      </div>
      <Field label="ช็อตเปิดคลิป (ฮุก)" hint="ช็อตแรกที่คนเห็น ควรเลือกจากช็อตที่ใช้ในคลิปนี้">
        <Select
          value={hook}
          onChange={(e) => onChange(selected, e.target.value)}
          disabled={disabled || selected.length === 0}
        >
          <option value="">ยังไม่เลือก</option>
          {shots
            .filter((s) => selected.includes(s.id))
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.n}. {s.name}
              </option>
            ))}
        </Select>
      </Field>
      {overused.length > 0 && (
        <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          <p>
            ช็อต {overused.map((id) => shots.find((s) => s.id === id)?.n).join(", ")} ถูกใช้ในคลิปอื่นครบ{" "}
            {MAX_CLIPS_PER_SHOT} คลิปแล้ว ใช้ซ้ำมากเสี่ยงให้คลิปดูซ้ำกัน ลองใช้ช็อตอื่นแทน
          </p>
        </div>
      )}
    </div>
  );
}