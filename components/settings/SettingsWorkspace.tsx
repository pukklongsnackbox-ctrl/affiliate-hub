"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  HardDriveDownload,
  RotateCcw,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import SectionCard from "@/components/ui/SectionCard";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { useConfirm } from "@/components/ui/useConfirm";
import { BACKUP_TABLES, downloadFullBackup, downloadTableCsv } from "@/lib/backup";
import { checkDriveStatus, type DriveStatus } from "@/lib/driveStatus";
import {
  createTemplate,
  deleteTemplate,
  fetchTemplates,
  type Template,
  type TemplateKind,
} from "@/lib/templates";
import {
  TRASH_KIND_LABEL,
  listTrash,
  restoreItem,
  type TrashItem,
} from "@/lib/trash";

export default function SettingsWorkspace() {
  const { confirm, dialog } = useConfirm();
  const [drive, setDrive] = useState<DriveStatus | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [trash, setTrash] = useState<TrashItem[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

  const [kind, setKind] = useState<TemplateKind>("caption");
  const [name, setName] = useState("");
  const [body, setBody] = useState("");

  const load = useCallback(async () => {
    try {
      const [t, tr] = await Promise.all([fetchTemplates(), listTrash()]);
      setTemplates(t);
      setTrash(tr);
      setError("");
    } catch (err) {
      const m = (err as { message?: string })?.message ?? "";
      setError(
        m.includes("templates")
          ? "ยังไม่มีตาราง templates ใน Supabase กรุณารัน SQL ของ Step 16 ก่อน"
          : "โหลดข้อมูลไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง"
      );
    }
  }, []);

  useEffect(() => {
    load();
    checkDriveStatus().then(setDrive);
  }, [load]);

  async function addTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !body.trim()) return setError("กรุณาใส่ชื่อและเนื้อหาเทมเพลต");
    try {
      await createTemplate(kind, name.trim(), body.trim());
      setName("");
      setBody("");
      setError("");
      load();
    } catch {
      setError("บันทึกเทมเพลตไม่สำเร็จ");
    }
  }

  async function removeTemplate(t: Template) {
    const ok = await confirm({
      title: "ลบเทมเพลตนี้?",
      message: `เทมเพลต ${t.name} จะถูกลบถาวร (คลิปที่เคยใช้เทมเพลตนี้ไม่ได้รับผลกระทบ)`,
      confirmLabel: "ลบเทมเพลต",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await deleteTemplate(t.id);
      load();
    } catch {
      setError("ลบเทมเพลตไม่สำเร็จ");
    }
  }

  async function restore(item: TrashItem) {
    const ok = await confirm({
      title: "กู้คืนรายการนี้?",
      message: `${TRASH_KIND_LABEL[item.kind]}: ${item.label} จะกลับไปแสดงในหน้าเดิม`,
      confirmLabel: "กู้คืน",
    });
    if (!ok) return;
    try {
      await restoreItem(item.kind, item.id);
      setNotice("กู้คืนเรียบร้อย");
      load();
    } catch (err) {
      const m = (err as { message?: string })?.message;
      setError(m ? `กู้คืนไม่สำเร็จ: ${m}` : "กู้คืนไม่สำเร็จ");
    }
  }

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label);
    try {
      await fn();
    } catch {
      setError("ดาวน์โหลดไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-5">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      <SectionCard title="การเชื่อมต่อ Google Drive" description="ใช้เก็บคลิปและปกคลิป">
        {drive === null ? (
          <p className="text-sm text-muted">กำลังตรวจสอบ...</p>
        ) : drive.ok ? (
          <p className="flex items-center gap-2 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
            เชื่อมต่ออยู่ อัปโหลดไฟล์ได้ตามปกติ
          </p>
        ) : (
          <div className="space-y-3 text-sm">
            <p className="flex items-center gap-2 font-medium text-red-600">
              <TriangleAlert className="h-4 w-4" strokeWidth={1.75} />
              เชื่อมต่อไม่ได้ ({drive.reason})
            </p>
            <ol className="list-decimal space-y-1 pl-5 text-muted">
              <li>เปิดเว็บบนเครื่องคุณที่ localhost:3000/api/google/connect</li>
              <li>กดอนุญาตด้วยบัญชี Google เดิม แล้วคัดลอก refresh token ใหม่</li>
              <li>แก้ GOOGLE_REFRESH_TOKEN ในไฟล์ .env.local แล้วรัน npm run dev ใหม่</li>
            </ol>
            <p className="text-xs text-muted">
              แอป Google ที่ยังเป็นโหมดทดสอบ token จะหมดอายุทุก 7 วัน จึงต้องทำซ้ำเป็นระยะ
            </p>
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="เทมเพลตแคปชั่นและแฮชแท็ก"
        description="เก็บข้อความที่ใช้บ่อย แล้วกดเลือกใส่ได้ในฟอร์มเพิ่มคลิป"
      >
        <form onSubmit={addTemplate} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="ประเภท">
              <Select value={kind} onChange={(e) => setKind(e.target.value as TemplateKind)}>
                <option value="caption">แคปชั่น</option>
                <option value="hashtags">แฮชแท็ก</option>
              </Select>
            </Field>
            <Field label="ชื่อเทมเพลต">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="เช่น แคปชั่นรีวิวทั่วไป" />
            </Field>
          </div>
          <Field label="เนื้อหา">
            <Textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
          <div className="flex justify-end">
            <Button type="submit">เพิ่มเทมเพลต</Button>
          </div>
        </form>

        {templates.length > 0 && (
          <ul className="mt-5 space-y-2 border-t border-line pt-4">
            {templates.map((t) => (
              <li
                key={t.id}
                className="flex items-start justify-between gap-3 rounded-2xl bg-white/50 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {t.name}{" "}
                    <span className="ml-1 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-normal text-accent">
                      {t.kind === "caption" ? "แคปชั่น" : "แฮชแท็ก"}
                    </span>
                  </p>
                  <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-xs text-muted">{t.body}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeTemplate(t)}
                  aria-label={`ลบ ${t.name}`}
                  className="shrink-0 rounded-full p-2 text-muted transition hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <SectionCard
        title="สำรองข้อมูล"
        description="ดาวน์โหลดเก็บไว้ในเครื่อง เผื่อกรณีฉุกเฉิน (ไฟล์คลิปอยู่ใน Google Drive อยู่แล้ว)"
      >
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => run("all", downloadFullBackup)} disabled={busy !== ""}>
            <HardDriveDownload className="h-4 w-4" strokeWidth={1.75} />
            {busy === "all" ? "กำลังเตรียมไฟล์..." : "สำรองทั้งหมด (JSON)"}
          </Button>
        </div>
        <p className="mb-2 mt-5 text-sm text-muted">หรือโหลดเป็นตาราง Excel (CSV) แยกทีละหมวด</p>
        <div className="flex flex-wrap gap-2">
          {BACKUP_TABLES.map((t) => (
            <button
              key={t.table}
              type="button"
              disabled={busy !== ""}
              onClick={() => run(t.table, () => downloadTableCsv(t.table))}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/55 px-3.5 py-1.5 text-sm text-ink transition hover:bg-white disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
              {t.label}
            </button>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="ถังขยะ"
        description="รายการที่ลบไปยังไม่หายถาวร กู้คืนได้ที่นี่"
      >
        {trash.length === 0 ? (
          <p className="text-sm text-muted">ถังขยะว่างเปล่า</p>
        ) : (
          <ul className="space-y-2">
            {trash.map((item) => (
              <li
                key={`${item.kind}-${item.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white/50 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.label}</p>
                  <p className="text-xs text-muted">
                    {TRASH_KIND_LABEL[item.kind]} · ลบเมื่อ{" "}
                    {new Date(item.deletedAt).toLocaleDateString("th-TH", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => restore(item)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-accent-soft px-3.5 py-1.5 text-xs font-medium text-accent transition hover:bg-accent/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  กู้คืน
                </button>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
      {dialog}
    </div>
  );
}