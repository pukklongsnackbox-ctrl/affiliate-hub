// มือถือบางรุ่นไม่ส่งชนิดไฟล์ (file.type ว่าง) จึงเดาจากนามสกุลไฟล์แทน
const BY_EXT: Record<string, string> = {
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  avi: "video/x-msvideo",
  mkv: "video/x-matroska",
  "3gp": "video/3gpp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
};

export function fileMime(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return BY_EXT[ext] ?? "";
}

export const isVideoOrImage = (file: File): boolean => {
  const m = fileMime(file);
  return m.startsWith("video/") || m.startsWith("image/");
};