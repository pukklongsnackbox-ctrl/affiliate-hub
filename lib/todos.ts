import { supabase } from "@/lib/supabase";

// To do ในปฏิทิน: ทำวันเดียว (start_date) หรือทำต่อเนื่องถึงวันที่ end_date
export type Todo = {
  id: string;
  title: string;
  start_date: string; // YYYY-MM-DD
  end_date: string | null;
  start_time: string | null; // HH:mm (ไม่ใส่ก็ได้)
  category: string | null; // เช่น ประชุม ถ่ายคลิป
  color: string | null; // สีของหมวดหมู่ (คีย์ใน TODO_COLORS)
  done: boolean;
  created_at: string;
};

// หมวดหมู่ตั้งต้น (สร้างหมวดใหม่ได้เอง หมวดที่เคยใช้จะขึ้นในรายการให้เลือก)
export const DEFAULT_TODO_CATEGORIES = ["ประชุม", "ถ่ายคลิป", "ตัดต่อ", "ลงคลิป", "อื่นๆ"];

export async function fetchTodos(): Promise<Todo[]> {
  const { data, error } = await supabase
    .from("todos")
    .select("*")
    .is("deleted_at", null)
    .order("start_date", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Todo[];
}

// สีหมวดหมู่ เลือกโทนที่ไม่ซ้ำกับสีสถานะคลิป (เทา เหลือง น้ำเงิน เขียว)
export const TODO_COLORS = [
  { key: "rose", label: "แดงกุหลาบ", chip: "bg-rose-100 text-rose-700", bar: "bg-rose-400" },
  { key: "fuchsia", label: "ชมพูบานเย็น", chip: "bg-fuchsia-100 text-fuchsia-700", bar: "bg-fuchsia-400" },
  { key: "violet", label: "ม่วง", chip: "bg-violet-100 text-violet-700", bar: "bg-violet-400" },
  { key: "cyan", label: "ฟ้าน้ำทะเล", chip: "bg-cyan-100 text-cyan-700", bar: "bg-cyan-400" },
  { key: "stone", label: "น้ำตาล", chip: "bg-stone-200 text-stone-700", bar: "bg-stone-500" },
  { key: "slate", label: "เทาเข้ม", chip: "bg-slate-200 text-slate-800", bar: "bg-slate-700" },
] as const;

// สีของ To do: ใช้สีที่เลือกไว้ ถ้ายังไม่เลือกให้ระบบกำหนดจากชื่อหมวด (เหมือนกันทุกครั้ง)
export function todoColor(key: string | null | undefined, category: string | null | undefined) {
  const found = TODO_COLORS.find((c) => c.key === key);
  if (found) return found;
  let h = 0;
  for (const ch of category ?? "") h = (h * 31 + ch.charCodeAt(0)) % 997;
  return TODO_COLORS[h % TODO_COLORS.length];
}

export type NewTodo = {
  title: string;
  start_date: string;
  end_date: string | null;
  start_time: string | null;
  category: string | null;
  color: string | null;
};

export async function createTodo(t: NewTodo): Promise<void> {
  const { error } = await supabase.from("todos").insert({ ...t, done: false });
  if (error) throw error;
}

export async function updateTodo(id: string, patch: NewTodo): Promise<void> {
  const { error } = await supabase.from("todos").update(patch).eq("id", id);
  if (error) throw error;
}

// เปลี่ยนสีให้ทั้งหมวด (ทุก To do ที่อยู่ในหมวดนี้)
export async function setCategoryColor(category: string, color: string): Promise<void> {
  const { error } = await supabase.from("todos").update({ color }).eq("category", category);
  if (error) throw error;
}

export async function setTodoDone(id: string, done: boolean): Promise<void> {
  const { error } = await supabase.from("todos").update({ done }).eq("id", id);
  if (error) throw error;
}

export async function trashTodo(id: string): Promise<void> {
  const { error } = await supabase
    .from("todos")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

// To do นี้ครอบคลุมวันที่ dayKey (YYYY-MM-DD) หรือไม่
export function todoCoversDay(t: Todo, dayKey: string): boolean {
  const end = t.end_date && t.end_date >= t.start_date ? t.end_date : t.start_date;
  return t.start_date <= dayKey && dayKey <= end;
}

export function todoEnd(t: Todo): string {
  return t.end_date && t.end_date >= t.start_date ? t.end_date : t.start_date;
}