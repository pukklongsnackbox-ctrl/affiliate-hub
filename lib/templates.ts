import { supabase } from "@/lib/supabase";

export type TemplateKind = "caption" | "hashtags";

export type Template = {
  id: string;
  kind: TemplateKind;
  name: string;
  body: string;
  created_at: string;
};

export async function fetchTemplates(): Promise<Template[]> {
  const { data, error } = await supabase
    .from("templates")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Template[];
}

export async function createTemplate(
  kind: TemplateKind,
  name: string,
  body: string
): Promise<void> {
  const { error } = await supabase.from("templates").insert({ kind, name, body });
  if (error) throw error;
}

export async function deleteTemplate(id: string): Promise<void> {
  const { error } = await supabase.from("templates").delete().eq("id", id);
  if (error) throw error;
}