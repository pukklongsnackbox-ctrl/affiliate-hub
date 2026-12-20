"use client";

import { useRef } from "react";
import { Upload, X } from "lucide-react";

type Props = {
  label: string;
  accept: string; // เว้นว่าง = ไม่จำกัด (iPhone จะไม่แปลงไฟล์ให้ ทำให้เร็วขึ้นมาก)
  file: File | null;
  onChange: (file: File | null) => void;
  hint?: string;
  disabled?: boolean;
};

export default function FilePicker({
  label,
  accept,
  file,
  onChange,
  hint,
  disabled,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      <input
        ref={inputRef}
        type="file"
        accept={accept || undefined}
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0] ?? null;
          e.target.value = "";
          onChange(picked);
        }}
      />
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-line bg-surface px-4 py-3">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-line px-3 py-1.5 text-sm transition hover:bg-zinc-50 disabled:opacity-50"
        >
          <Upload className="h-4 w-4" strokeWidth={1.75} />
          เลือกไฟล์
        </button>
        <span className="min-w-0 flex-1 truncate text-sm text-muted">
          {file ? file.name : (hint ?? "ยังไม่ได้เลือกไฟล์")}
        </span>
        {file && !disabled && (
          <button
            type="button"
            aria-label="ลบไฟล์ที่เลือก"
            onClick={() => onChange(null)}
            className="shrink-0 rounded-lg p-1 text-muted transition hover:bg-zinc-100 hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        )}
      </div>
    </div>
  );
}