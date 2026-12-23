// วันสำคัญที่แสดงในปฏิทินคอนเทนต์ (ช่วยวางแผนว่าวันไหนควรลงคลิป)
//  - holiday = วันหยุด/วันสำคัญของไทย (ตัวเลขวันที่เป็นสีแดง)
//  - sale    = วันขายใหญ่/แคมเปญที่คนซื้อของเยอะ (ตัวเลขวันที่เป็นสีส้ม)
// หมายเหตุ: วันแคมเปญเป็นช่วงที่ร้านค้าออนไลน์นิยมจัดโปรโดยทั่วไป ไม่ใช่ตารางทางการของ Shopee/TikTok
// วันทางพุทธที่เปลี่ยนทุกปีต้องเพิ่มเองในตาราง LUNAR_DAYS ด้านล่างเมื่อขึ้นปีใหม่

export type SpecialDay = { name: string; kind: "holiday" | "sale" };

const FIXED_HOLIDAYS: Record<string, string> = {
  "01-01": "วันขึ้นปีใหม่",
  "04-06": "วันจักรี",
  "04-13": "วันสงกรานต์",
  "04-14": "วันสงกรานต์",
  "04-15": "วันสงกรานต์",
  "05-01": "วันแรงงาน",
  "05-04": "วันฉัตรมงคล",
  "06-03": "วันเฉลิมฯ สมเด็จพระราชินี",
  "07-28": "วันเฉลิมฯ ร.10",
  "08-12": "วันแม่แห่งชาติ",
  "10-13": "วันนวมินทรมหาราช",
  "10-23": "วันปิยมหาราช",
  "12-05": "วันพ่อแห่งชาติ",
  "12-10": "วันรัฐธรรมนูญ",
  "12-31": "วันสิ้นปี",
};

// วันตามปฏิทินจันทรคติ (ระบุเป็นรายปี)
const LUNAR_DAYS: Record<string, string> = {
  "2027-02-21": "วันมาฆบูชา",
  "2027-05-20": "วันวิสาขบูชา",
  "2027-07-19": "วันอาสาฬหบูชา",
  "2027-07-20": "วันเข้าพรรษา",
};

const FIXED_EVENTS: Record<string, string> = {
  "02-14": "วาเลนไทน์",
  "12-25": "คริสต์มาส",
};

const pad = (n: number) => String(n).padStart(2, "0");

// วันศุกร์ที่ 4 ของเดือนพฤศจิกายน
function blackFriday(year: number): string {
  const first = new Date(year, 10, 1).getDay(); // 0=อาทิตย์
  const firstFriday = 1 + ((5 - first + 7) % 7);
  return `${year}-11-${pad(firstFriday + 21)}`;
}

export function specialDaysOn(dayKey: string): SpecialDay[] {
  const [y, m, d] = dayKey.split("-").map(Number);
  const md = `${pad(m)}-${pad(d)}`;
  const out: SpecialDay[] = [];

  if (FIXED_HOLIDAYS[md]) out.push({ name: FIXED_HOLIDAYS[md], kind: "holiday" });
  if (LUNAR_DAYS[dayKey]) out.push({ name: LUNAR_DAYS[dayKey], kind: "holiday" });

  if (m === d) out.push({ name: m === 11 || m === 12 ? `แคมเปญใหญ่ ${m}.${m}` : `แคมเปญเลขคู่ ${m}.${m}`, kind: "sale" });
  if (d === 25) out.push({ name: "วันเงินเดือนออก (25)", kind: "sale" });
  if (dayKey === blackFriday(y)) out.push({ name: "แบล็กฟรายเดย์", kind: "sale" });
  if (FIXED_EVENTS[md]) out.push({ name: FIXED_EVENTS[md], kind: "sale" });

  return out;
}