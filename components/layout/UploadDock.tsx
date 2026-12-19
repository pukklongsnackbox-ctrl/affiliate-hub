"use client";

import { useState, useSyncExternalStore } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, CircleAlert, Loader2, RotateCw, X } from "lucide-react";
import {
  clearFinishedUploads,
  dismissUpload,
  getUploadsServerSnapshot,
  getUploadsSnapshot,
  retryUpload,
  subscribeUploads,
} from "@/lib/uploadQueue";

// กล่องแสดงความคืบหน้าอัปโหลดเบื้องหลัง ลอยมุมขวาล่างของทุกหน้า
export default function UploadDock() {
  const jobs = useSyncExternalStore(subscribeUploads, getUploadsSnapshot, getUploadsServerSnapshot);
  const [open, setOpen] = useState(true);

  if (jobs.length === 0) return null;

  const active = jobs.filter((j) => j.state === "up" || j.state === "wait");
  const failed = jobs.filter((j) => j.state === "error").length;
  const doneCount = jobs.filter((j) => j.state === "done").length;
  const current = jobs.find((j) => j.state === "up");

  const title =
    active.length > 0
      ? `กำลังอัปโหลด ${doneCount + 1 > jobs.length ? jobs.length : doneCount + (current ? 1 : 0)}/${jobs.length}`
      : failed > 0
        ? `อัปโหลดไม่สำเร็จ ${failed} ไฟล์`
        : `อัปโหลดเสร็จ ${doneCount} ไฟล์`;

  return (
    <div className="fixed inset-x-3 bottom-24 z-30 md:inset-x-auto md:bottom-5 md:right-5 md:w-96">
      <div className="overflow-hidden rounded-[28px] border border-white/70 bg-white/70 shadow-glass backdrop-blur-2xl">
        <div className="flex items-center gap-3 px-4 py-3">
          {active.length > 0 ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent" strokeWidth={2} />
          ) : failed > 0 ? (
            <CircleAlert className="h-4 w-4 shrink-0 text-red-500" strokeWidth={2} />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" strokeWidth={2} />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{title}</p>
            {current && <p className="truncate text-xs text-muted">{current.label}</p>}
          </div>
          {active.length === 0 && (
            <button
              type="button"
              onClick={clearFinishedUploads}
              className="text-xs text-accent hover:underline"
            >
              ล้างรายการ
            </button>
          )}
          <button
            type="button"
            aria-label={open ? "ย่อ" : "ขยาย"}
            onClick={() => setOpen(!open)}
            className="rounded-full p-1.5 text-muted hover:bg-white hover:text-ink"
          >
            {open ? <ChevronDown className="h-4 w-4" strokeWidth={1.75} /> : <ChevronUp className="h-4 w-4" strokeWidth={1.75} />}
          </button>
        </div>
        {current && (
          <div className="h-1 bg-white/80">
            <div className="h-full bg-accent transition-all" style={{ width: `${current.percent}%` }} />
          </div>
        )}
        {open && (
          <ul className="max-h-60 divide-y divide-white/60 overflow-y-auto border-t border-white/60">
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
        )}
      </div>
    </div>
  );
}