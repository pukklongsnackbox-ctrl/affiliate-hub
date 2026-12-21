"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { FOOTAGE_STATUSES, FOOTAGE_TAGS } from "@/config/footage";
import { updateFootage, type Footage } from "@/lib/footage";

export default function EditFootage({
  footage,
  onCancel,
  onDone,
}: {
  footage: Footage;
  onCancel: () => void;
  onDone: () => void;
}) {
  const [tags, setTags] = useState<string[]>(footage.tags);
  const [status, setStatus] = useState(footage.status);
  const [note, setNote] = useState(footage.note ?? "");
  const [link, setLink] = useState(footage.link_url ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setBusy(true);
    try {
      await updateFootage(footage.id, {
        tags,
        status,
        note: note.trim() || null,
        link_url: link.trim() || null,
      });
      onDone();
    } catch {
      setError("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
      setBusy(false);
    }
  }

  return (
    <Modal title="แก้ไขข้อมูลฟุตเทจ" description={footage.file_name} onClose={onCancel}>
      <div className="space-y-4">
        <div>
          <span className="mb-1.5 block text-sm font-medium">แท็กช็อต</span>
          <div className="flex flex-wrap gap-2">
            {FOOTAGE_TAGS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTags((c) => (c.includes(t) ? c.filter((x) => x !== t) : [...c, t]))}
                className={`rounded-full border px-3.5 py-1.5 text-sm transition ${
                  tags.includes(t)
                    ? "border-accent bg-accent-soft font-medium text-accent"
                    : "border-white/70 bg-white/50 text-muted hover:text-ink"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <Field label="สถานะ">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            {FOOTAGE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="ลิงก์ข้อมูล">
          <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." />
        </Field>
        <Field label="โน้ต">
          <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            ยกเลิก
          </Button>
          <Button onClick={save} disabled={busy}>
            {busy ? "กำลังบันทึก..." : "บันทึก"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}