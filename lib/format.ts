// ฟังก์ชันแสดงวันที่ / เวลา เป็นรูปแบบไทย

export function formatDate(value: string): string {
  // "2026-12-15" -> อ่านเป็นเวลาท้องถิ่น ไม่ให้วันเพี้ยนเพราะ timezone
  const date =
    value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
  return date.toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// แปลงเวลาจากฐานข้อมูล (ISO) เป็นรูปแบบที่ช่องเลือกวันเวลาใช้ได้ เช่น 2026-12-20T18:00
export function toDateTimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}