"use client";

import { useMemo, useState } from "react";
import { Lightbulb, Pencil, Plus } from "lucide-react";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import EmptyState from "@/components/ui/EmptyState";
import Field from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import StatusSelect from "@/components/posts/StatusSelect";
import { findBannedWords } from "@/lib/bannedWords";
import {
  clipErrorMessage,
  createClip,
  toNewClip,
  updateClip,
  updateClipStatus,
  type Clip,
} from "@/lib/clips";
import type { Product } from "@/lib/products";

type Props = { clips: Clip[]; products: Product[]; onChanged: () => void };

// คลังไอเดียและสคริปต์ = คลิปที่ยังเป็นสถานะ "ไอเดีย" (พอพร้อมก็เปลี่ยนสถานะไปต่อได้)
export default function IdeasTab({ clips, products, onChanged }: Props) {
  const ideas = useMemo(() => clips.filter((c) => c.status === "ไอเดีย"), [clips]);
  const [editing, setEditing] = useState<Clip | "new" | null>(null);
  const [error, setError] = useState("");
  const productName = (id: string | null) => products.find((p) => p.id === id)?.name;

  async function changeStatus(c: Clip, status: string) {
    try {
      await updateClipStatus(c.id, status);
      onChanged();
    } catch {
      setError("เปลี่ยนสถานะไม่สำเร็จ");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[28px] border border-white/70 bg-white/50 p-5 shadow-glass backdrop-blur-2xl">
        <div>
          <p className="text-sm font-semibold">คลังไอเดียและสคริปต์ ({ideas.length})</p>
          <p className="text-xs text-muted">จดไอเดียไว้ก่อน พอพร้อมเปลี่ยนสถานะเป็น ตัดแล้ว / พร้อมลง ได้เลย</p>
        </div>
        <Button onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          เพิ่มไอเดีย
        </Button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}

      {ideas.length === 0 ? (
        <EmptyState icon={Lightbulb} title="ยังไม่มีไอเดีย" description="กด เพิ่มไอเดีย แล้วจดหัวข้อกับบทพูดไว้" />
      ) : (
        <ul className="space-y-3">
          {ideas.map((c) => {
            const hits = findBannedWords(c.script ?? "");
            return (
              <li key={c.id} className="rounded-[28px] border border-white/70 bg-white/55 p-5 shadow-glass backdrop-blur-2xl">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{c.description || "ไอเดียไม่มีชื่อ"}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {c.title}
                      {productName(c.product_id) ? ` · ${productName(c.product_id)}` : ""}
                    </p>
                  </div>
                  <StatusSelect value={c.status} onChange={(s) => changeStatus(c, s)} />
                </div>
                {c.script && (
                  <p className="mt-3 line-clamp-4 whitespace-pre-line rounded-2xl bg-white/50 p-3 text-sm leading-relaxed">
                    {c.script}
                  </p>
                )}
                {hits.length > 0 && (
                  <p className="mt-2 text-xs text-amber-700">คำเสี่ยงในสคริปต์: {hits.join(", ")}</p>
                )}
                <div className="mt-3 flex items-center gap-2">
                  {c.script && <CopyButton text={c.script} label="คัดลอกสคริปต์" />}
                  <button
                    type="button"
                    onClick={() => setEditing(c)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs text-muted transition hover:text-ink"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                    แก้ไข
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing && (
        <IdeaModal
          clip={editing === "new" ? undefined : editing}
          products={products}
          onCancel={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            onChanged();
          }}
        />
      )}
    </div>
  );
}

function IdeaModal({
  clip,
  products,
  onCancel,
  onDone,
}: {
  clip?: Clip;
  products: Product[];
  onCancel: () => void;
  onDone: () => void;
}) {
  const [topic, setTopic] = useState(clip?.description ?? "");
  const [productId, setProductId] = useState(clip?.product_id ?? "");
  const [script, setScript] = useState(clip?.script ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (!topic.trim()) {
      setError("กรุณาใส่หัวข้อไอเดีย");
      return;
    }
    setBusy(true);
    try {
      const patch = {
        description: topic.trim(),
        product_id: productId || null,
        script: script.trim() || null,
      };
      if (clip) {
        await updateClip(clip, { ...toNewClip(clip), ...patch });
      } else {
        await createClip({
          ...patch,
          status: "ไอเดีย",
          edit_date: null,
          publish_at: null,
          caption: null,
          hashtags: null,
          platforms: [],
          shot_ids: [],
          hook_shot_id: null,
          footage_ids: [],
        });
      }
      onDone();
    } catch (err) {
      setError(clipErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title={clip ? "แก้ไขไอเดีย" : "เพิ่มไอเดีย"} onClose={onCancel} wide>
      <div className="space-y-4">
        <Field label="หัวข้อไอเดีย">
          <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="เช่น 3 เหตุผลที่ครีมกันแดดตัวนี้ไม่เหนอะ" />
        </Field>
        <Field label="สินค้า (ไม่ใส่ก็ได้)">
          <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
            <option value="">ไม่ระบุสินค้า</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="สคริปต์ / บทพูด">
          <Textarea rows={8} value={script} onChange={(e) => setScript(e.target.value)} placeholder="ฮุกเปิดคลิป, เนื้อหา, ปิดท้าย..." />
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