"use client";

import { useState, useSyncExternalStore } from "react";
import { CheckCircle2, ChevronDown, CircleAlert, Loader2, RotateCw, X } from "lucide-react";
import {
  clearFinishedUploads,
  dismissUpload,
  getUploadsServerSnapshot,
  getUploadsSnapshot,
  retryUpload,
  subscribeUploads,
} from "@/lib/uploadQueue";

// ปุ่มเล็กๆ มุมจอแสดงความคืบหน้าอัปโหลดเบื้องหลัง กดแล้วค่อยขยายดูรายการเต็ม
export default function UploadDock() {
  const jobs = useSyncExternalStore(subscribeUploads, getUploadsSnapshot, getUploadsServerSnapshot);
  const [open, setOpen] = useState(false);

  if (jobs.length === 0) return null;

  const active = jobs.filter((j) => j.state === "up" || j.state === "wait");
  const failed = jobs.filter((j) => j.state === "error").length;
  const doneCount = jobs.filter((j) => j.state === "done").length;
  const current = jobs.find((j) => j.state === "up");

  const title =
    active.length > 0
      ? `กำลังอัปโหลด ${Math.min(jobs.length, doneCount + (current ? 1 : 0))}/${jobs.length}`
      : failed > 0
        ? `อัปโหลดไม่สำเร็จ ${failed} ไฟล์`
        : `อัปโหลดเสร็จ ${doneCount} ไฟล์`;

  const icon =
    active.length > 0 ? (
      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent" strokeWidth={2} />
    ) : failed > 0 ? (
      <CircleAlert className="h-4 w-4 shrink-0 text-red-500" strokeWidth={2} />
    ) : (
      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" strokeWidth={2} />
    );

  // แบบย่อ: ปุ่มเม็ดยาเล็กๆ มุมขวาล่าง (อยู่เหนือแถบเมนู)
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="ดูความคืบหน้าอัปโหลด"
        className="fixed bottom-[5.5rem] right-3 z-30 flex items-center gap-2 rounded-full border border-white/70 bg-white/80 px-3.5 py-2 text-xs font-medium shadow-glass backdrop-blur-2xl md:bottom-5 md:right-5"
      >
        {icon}
        <span>{active.length > 0 ? `${title}${current ? ` · ${current.percent}%` : ""}` : title}</span>
      </button>
    );
  }

  // แบบขยาย
  return (
    <div className="fixed inset-x-3 bottom-[5.5rem] z-30 md:inset-x-auto md:bottom-5 md:right-5 md:w-96">
      <div className="overflow-hidden rounded-[28px] border border-white/70 bg-white/85 shadow-glass backdrop-blur-2xl">
        <div className="flex items-center gap-3 px-4 py-3">
          {icon}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{title}</p>
            {current && <p className="truncate text-xs text-muted">{current.label}</p>}
          </div>
          {active.length === 0 && (
            <button
              type="button"
              onClick={() => {
                clearFinishedUploads();
                setOpen(false);
              }}
              className="text-xs text-accent hover:underline"
            >
              ล้างรายการ
            </button>
          )}
          <button
            type="button"
            aria-label="ย่อ"
            onClick={() => setOpen(false)}
            className="rounded-full p-1.5 text-muted hover:bg-white hover:text-ink"
          >
            <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
        {current && (
          <div className="h-1 bg-white/80">
            <div className="h-full bg-accent transition-all" style={{ width: `${current.percent}%` }} />
          </div>
        )}
        <ul className="max-h-[50vh] divide-y divide-white/60 overflow-y-auto border-t border-white/60">
          {jobs.map((j) => (
            <li key={j.id} className="flex items-center gap-3 px-4 py-2.5 text-xs">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{j.label}</span>
                {j.state === "error" && <span className="block truncate text-red-600">{j.error}</span>}
              </span>
              {j.state === "up" && <span className="shrink-0 text-muted">{j.percent}%</span>}
              {j.state === "wait" && <span className="shrink-0 text-muted">รอคิว</span>}
              {j.state === "done" && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" strokeWidth={2} />}
              {j.state === "error" && (
                <button
                  type="button"
                  aria-label="ลองใหม่"
                  onClick={() => retryUpload(j.id)}
                  className="rounded-full p-1.5 text-accent hover:bg-white"
                >
                  <RotateCw className="h-4 w-4" strokeWidth={1.75} />
                </button>
              )}
              {(j.state === "done" || j.state === "error") && (
                <button
                  type="button"
                  aria-label="เอาออก"
                  onClick={() => dismissUpload(j.id)}
                  className="rounded-full p-1.5 text-muted hover:bg-white hover:text-ink"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}