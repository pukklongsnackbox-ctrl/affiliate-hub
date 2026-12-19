"use client";

import type { Footage } from "@/lib/footage";

type Props = {
  footages: Footage[]; // ฟุตเทจของสินค้านั้น
  selected: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
};

// เลือกฟุตเทจที่ใช้ตัดคลิป (แสดงเฉพาะฟุตเทจของสินค้าที่เลือก)
export default function FootagePicker({ footages, selected, onChange, disabled }: Props) {
  if (footages.length === 0) {
    return <p className="text-xs text-muted">สินค้านี้ยังไม่มีฟุตเทจ (อัปโหลดได้ที่หน้า สินค้า แท็บ ฟุตเทจ)</p>;
  }
  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium">ฟุตเทจที่ใช้ตัดคลิปนี้</span>
      <ul className="max-h-48 space-y-1.5 overflow-y-auto">
        {footages.map((f) => {
          const on = selected.includes(f.id);
          return (
            <li key={f.id}>
              <label
                className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-sm transition ${
                  on ? "border-accent bg-accent-soft" : "border-white/70 bg-white/50"
                }`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  disabled={disabled}
                  onChange={() => onChange(on ? selected.filter((x) => x !== f.id) : [...selected, f.id])}
                  className="h-4 w-4 accent-[#4a6cf0]"
                />
                <span className="min-w-0 flex-1 truncate">{f.file_name}</span>
                {f.tags.length > 0 && <span className="shrink-0 text-xs text-muted">{f.tags.join(", ")}</span>}
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}