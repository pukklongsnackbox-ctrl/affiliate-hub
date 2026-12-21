import { supabase } from "@/lib/supabase";

// To do ในปฏิทิน: ทำวันเดียว (start_date) หรือทำต่อเนื่องถึงวันที่ end_date
export type Todo = {
  id: string;
  title: string;
  start_date: string; // YYYY-MM-DD
  end_date: string | null;
  done: boolean;
  created_at: string;
};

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

export async function createTodo(title: string, startDate: string, endDate: string | null): Promise<void> {
  const { error } = await supabase
    .from("todos")
    .insert({ title, start_date: startDate, end_date: endDate, done: false });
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