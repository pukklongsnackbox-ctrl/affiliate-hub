// ตัวช่วยเกี่ยวกับ Google Drive
// รูปปกจะแสดงได้เมื่อไฟล์ใน Drive ตั้งสิทธิ์เป็น "ใครมีลิงก์ก็ดูได้" (ระบบจะตั้งให้อัตโนมัติใน Step 9)

export function driveThumbnailUrl(fileId: string, width = 600): string {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w${width}`;
}