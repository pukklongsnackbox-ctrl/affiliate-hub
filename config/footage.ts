// ตั้งค่าส่วนฟุตเทจ (แก้ชื่อโฟลเดอร์ แท็ก และสถานะได้ที่นี่)

// โฟลเดอร์หลักของฟุตเทจใน Drive: ช่องแอฟฟิลิเอท / ฟุตเทจ / <ชื่อสินค้า> / <วันที่> / ไฟล์
export const DRIVE_FOOTAGE_FOLDER = "ฟุตเทจ";

export const FOOTAGE_LABEL = "Footage";

export const FOOTAGE_TAGS = [
  "ช็อตหน้า",
  "ช็อตใช้งาน",
  "โคลสอัพ",
  "แกะกล่อง",
  "เปรียบเทียบ",
  "บรรยากาศ",
] as const;

export const FOOTAGE_STATUSES = ["ยังไม่ตัดต่อ", "ตัดต่อแล้ว"] as const;
export type FootageStatus = (typeof FOOTAGE_STATUSES)[number];