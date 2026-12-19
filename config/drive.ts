// ค่าตั้งต้นของ Google Drive แก้ชื่อโฟลเดอร์ / รูปแบบชื่อไฟล์ได้ที่นี่ที่เดียว
// หมายเหตุ: ให้ระบบสร้างโฟลเดอร์เองตอนอัปโหลดครั้งแรก (อย่าสร้างโฟลเดอร์ชื่อเดียวกันเองใน Drive)

export const DRIVE_ROOT_FOLDER = "ช่องแอฟฟิลิเอท";

export const DRIVE_FOLDERS = {
  video: "คลิป",
  cover: "ปกคลิป",
} as const;

export type DriveKind = keyof typeof DRIVE_FOLDERS;

// คำท้ายชื่อไฟล์ เช่น 1612-2026_01_Clip.mp4 และ 1612-2026_01_Cover.jpg
export const FILE_LABELS: Record<DriveKind, string> = {
  video: "Clip",
  cover: "Cover",
};

// รูปแบบวันที่ในชื่อไฟล์ (เปลี่ยนได้ที่บรรทัดนี้บรรทัดเดียว)
//   "DDMM-YYYY"  -> 1612-2026  (แบบที่ใช้อยู่ตอนนี้)
//   "YYYY-MM-DD" -> 2026-12-16 (เรียงตามเวลาถูกต้องเมื่อดูใน Drive)
export const FILE_DATE_FORMAT: "DDMM-YYYY" | "YYYY-MM-DD" = "DDMM-YYYY";