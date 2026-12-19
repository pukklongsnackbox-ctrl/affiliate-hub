"use client";

import { useRef, useState } from "react";
import { RefreshCw, Upload } from "lucide-react";
import { useConfirm } from "@/components/ui/useConfirm";
import type { DriveKind } from "@/config/drive";
import type { Clip } from "@/lib/clips";
import { uploadClipFile } from "@/lib/driveUpload";

type Props = {
  clip: Clip;
  kind: DriveKind;
  accept: string;
  label: string;
  hasFile: boolean; // true = เปลี่ยนไฟล์เดิม (จะถามยืนยันก่อน และย้ายไฟล์เดิมไปถังขยะ)
  onDone: () => void;
};

// ปุ่มอัปโหลด / เปลี่ยนไฟล์ใน Google Drive สำหรับคลิปที่บันทึกไว้แล้ว (ใช้ในหน้ารายละเอียด)
export default function DriveUploadButton({
  clip,
  kind,
  accept,
  label,
  hasFile,
  onDone,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { confirm, dialog } = useConfirm();
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function handleFile(file: File) {
    setError("");

    if (hasFile) {
      const ok = await confirm({
        title: kind === "video" ? "เปลี่ยนไฟล์คลิป?" : "เปลี่ยนปกคลิป?",
        message: (
          <>
            ไฟล์ใหม่:{" "}
            <span className="break-all font-medium text-ink">{file.name}</span>
            <br />
            ไฟล์เดิมใน Google Drive จะถูกย้ายไปถังขยะ (กู้คืนได้ภายใน 30 วัน)
          </>
        ),
        confirmLabel: "เปลี่ยนไฟล์",
        tone: "danger",
      });
      if (!ok) return;
    }

    setPercent(0);
    try {
      await uploadClipFile(clip, kind, file, setPercent);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "อัปโหลดไม่สำเร็จ");
    } finally {
      setPercent(null);
    }
  }

  const busy = percent !== null;
  const Icon = hasFile ? RefreshCw : Upload;

  return (
    <>
      <span className="inline-flex flex-col items-start gap-1">
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            e.target.value = "";
            if (picked) handleFile(picked);
          }}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className={
            hasFile
              ? "inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs text-muted transition hover:text-ink disabled:opacity-60"
              : "inline-flex items-center gap-1.5 text-accent hover:underline disabled:opacity-60"
          }
        >
          <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
          {busy ? `กำลังอัปโหลด ${percent}%` : label}
        </button>
        {error && <span className="text-xs text-red-600">{error}</span>}
      </span>
      {dialog}
    </>
  );
}