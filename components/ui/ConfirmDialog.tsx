"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Info, TriangleAlert } from "lucide-react";

export type ConfirmOptions = {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
};

type Props = ConfirmOptions & {
  onConfirm: () => void;
  onCancel: () => void;
};

// ป๊อปอัพยืนยันก่อนแก้ไข / เปลี่ยน / ลบ
export default function ConfirmDialog({
  title,
  message,
  confirmLabel = "ยืนยัน",
  cancelLabel = "ยกเลิก",
  tone = "default",
  onConfirm,
  onCancel,
}: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // กด Esc = ยกเลิก (และไม่ให้ไปปิดหน้ารายละเอียดที่อยู่ด้านหลัง)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCancel();
      }
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onCancel]);

  const danger = tone === "danger";

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/25 p-5 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-[32px] border border-white/70 bg-white/80 p-6 text-center shadow-[inset_0_1px_0_rgb(255_255_255),0_30px_80px_-20px_rgb(40_50_120/0.45)] backdrop-blur-2xl"
      >
        <div
          className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
            danger ? "bg-red-50 text-red-600" : "bg-accent-soft text-accent"
          }`}
        >
          {danger ? (
            <TriangleAlert className="h-5 w-5" strokeWidth={1.75} />
          ) : (
            <Info className="h-5 w-5" strokeWidth={1.75} />
          )}
        </div>

        <h3 className="mt-4 text-base font-semibold">{title}</h3>
        {message && (
          <div className="mt-2 text-sm leading-relaxed text-muted">
            {message}
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-white/80 bg-white/70 px-4 py-2.5 text-sm font-medium transition hover:bg-white"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            autoFocus
            className={`rounded-full px-4 py-2.5 text-sm font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.4)] transition ${
              danger
                ? "bg-red-600 hover:bg-red-700"
                : "bg-accent hover:bg-accent-hover"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}