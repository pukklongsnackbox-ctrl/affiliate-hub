"use client";

import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { addOption, fetchOptions, type OptionKind } from "@/lib/options";

type Props = {
  kind: OptionKind;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  addLabel: string; // เช่น "เพิ่มหมวดหมู่ใหม่"
  disabled?: boolean;
};

const NEW_VALUE = "__new__";

// ดรอปดาวที่เลือกจากรายการเท่านั้น (กันพิมพ์ผิด) และเพิ่มตัวเลือกใหม่ได้ในช่องเดียวกัน
export default function OptionSelect({
  kind,
  value,
  onChange,
  placeholder,
  addLabel,
  disabled,
}: Props) {
  const [options, setOptions] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchOptions(kind)
      .then(setOptions)
      .catch(() => setError("โหลดรายการไม่สำเร็จ"));
  }, [kind]);

  // ข้อมูลเก่าที่ไม่อยู่ในรายการ ยังต้องแสดงได้
  const shown =
    value && !options.some((o) => o.toLowerCase() === value.toLowerCase())
      ? [...options, value]
      : options;

  async function handleAdd() {
    const name = draft.trim();
    if (!name) return;
    const existing = shown.find((o) => o.toLowerCase() === name.toLowerCase());
    if (existing) {
      onChange(existing);
    } else {
      try {
        await addOption(kind, name);
        setOptions((prev) => [...prev, name]);
        onChange(name);
      } catch {
        setError("เพิ่มไม่สำเร็จ ลองใหม่อีกครั้ง");
        return;
      }
    }
    setDraft("");
    setError("");
    setAdding(false);
  }

  if (adding) {
    return (
      <div className="space-y-1.5">
        <div className="flex gap-2">
          <Input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder={addLabel}
          />
          <button
            type="button"
            onClick={handleAdd}
            aria-label="บันทึกตัวเลือกใหม่"
            className="shrink-0 rounded-xl bg-accent px-3.5 text-white transition hover:bg-accent-hover"
          >
            <Check className="h-4 w-4" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={() => {
              setAdding(false);
              setDraft("");
              setError("");
            }}
            aria-label="ยกเลิก"
            className="shrink-0 rounded-xl border border-line px-3.5 text-muted transition hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <Select
        value={value}
        disabled={disabled}
        onChange={(e) => {
          if (e.target.value === NEW_VALUE) setAdding(true);
          else onChange(e.target.value);
        }}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {shown.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
        <option value={NEW_VALUE}>+ {addLabel}</option>
      </Select>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}