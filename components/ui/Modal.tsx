"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

type Props = {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
};

// ป๊อปอัพกระจกแบบ iOS: บนมือถือเลื่อนขึ้นมาจากด้านล่าง บนคอมอยู่กลางจอ
// ไม่ปิดเมื่อกดพื้นที่ว่างด้านนอก (กันข้อมูลที่กรอกไว้หาย) ปิดด้วยปุ่ม X หรือกด Esc
export default function Modal({
  title,
  description,
  onClose,
  children,
  wide,
}: Props) {
  // วาดป๊อปอัปไว้ที่ชั้นนอกสุดของหน้า (body) กันถูกขังอยู่ในการ์ดกระจกจนกดปิดไม่ได้
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/25 backdrop-blur-sm md:items-center md:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[32px] border border-white/70 bg-white/80 shadow-[inset_0_1px_0_rgb(255_255_255),0_30px_80px_-20px_rgb(40_50_120/0.45)] backdrop-blur-2xl md:rounded-[32px] ${
          wide ? "md:max-w-4xl" : "md:max-w-2xl"
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 md:px-7">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
            {description && (
              <p className="mt-0.5 text-sm text-muted">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="shrink-0 rounded-full p-2 text-muted transition hover:bg-white hover:text-ink"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-5 md:px-7 md:py-6">{children}</div>
      </div>
    </div>,
    document.body
  );
}