import { FILE_DATE_FORMAT, FILE_LABELS, type DriveKind } from "@/config/drive";
import { FOOTAGE_LABEL } from "@/config/footage";

export function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot > 0 ? fileName.slice(dot).toLowerCase() : "";
}

// รับวันที่แบบ 2026-12-16 แล้วจัดรูปแบบตาม FILE_DATE_FORMAT
export function formatDatePart(isoDate: string): string {
  const [year, month, day] = isoDate.slice(0, 10).split("-");
  return FILE_DATE_FORMAT === "DDMM-YYYY"
    ? `${day}${month}-${year}`
    : `${year}-${month}-${day}`;
}

type NamingClip = {
  edit_date: string | null;
  created_at: string;
  clip_seq: number; // ลำดับคลิปของวันที่ตัดนั้น (1, 2, 3, ...)
};

// รหัสคลิป เช่น 1612-2026_01 (ใช้เป็นชื่อคลิปในเว็บ และเป็นส่วนหน้าของชื่อไฟล์)
export function buildClipCode(clip: NamingClip): string {
  const date = formatDatePart(
    clip.edit_date ?? new Date(clip.created_at).toLocaleDateString("en-CA")
  );
  const seq = String(clip.clip_seq).padStart(2, "0");
  return `${date}_${seq}`;
}

// 1612-2026_01_Clip.mp4  /  1612-2026_01_Cover.jpg
export function buildDriveFileName(
  clip: NamingClip,
  kind: DriveKind,
  originalName: string
): string {
  return `${buildClipCode(clip)}_${FILE_LABELS[kind]}${extensionOf(originalName)}`;
}

// ชื่อโฟลเดอร์ใน Drive ห้ามมีอักขระพิเศษบางตัว
export function safeName(name: string, fallback: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return cleaned || fallback;
}

// 1912-2026_ชื่อสินค้า_01_Footage.mp4
export function buildFootageFileName(
  shootDate: string,
  productName: string,
  seq: number,
  originalName: string
): string {
  return `${formatDatePart(shootDate)}_${safeName(productName, "สินค้า")}_${String(seq).padStart(2, "0")}_${FOOTAGE_LABEL}${extensionOf(originalName)}`;
}