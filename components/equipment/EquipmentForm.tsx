"use client";

import { useState } from "react";
import { clearDraft, useDraft } from "@/lib/draft";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import OptionSelect from "@/components/ui/OptionSelect";
import Textarea from "@/components/ui/Textarea";
import Modal from "@/components/ui/Modal";
import { useConfirm } from "@/components/ui/useConfirm";
import {
  createEquipment,
  updateEquipment,
  type EquipmentItem,
} from "@/lib/equipment";

type Props = {
  item?: EquipmentItem; // ถ้ามี = แก้ไข
  onDone: () => void;
  onCancel: () => void;
};

export default function EquipmentForm({ item, onDone, onCancel: cancelProp }: Props) {
  const dk = item ? null : "equipment-new";
  const onCancel = () => {
    clearDraft(dk);
    cancelProp();
  };
  const { confirm, dialog } = useConfirm();
  const [name, setName] = useDraft(dk, "name", item?.name ?? "");
  const [category, setCategory] = useDraft(dk, "category", item?.category ?? "");
  const [price, setPrice] = useDraft(dk, "price", item ? String(item.price) : "");
  const [channel, setChannel] = useDraft(dk, "channel", item?.purchase_channel ?? "");
  const [date, setDate] = useDraft(dk, "date", 
    item?.purchase_date ?? new Date().toLocaleDateString("en-CA")
  );
  const [note, setNote] = useDraft(dk, "note", item?.note ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(price);
    if (!name.trim()) return setError("กรุณาใส่ชื่ออุปกรณ์");
    if (!category) return setError("กรุณาเลือกหมวดหมู่");
    if (!Number.isFinite(amount) || amount < 0)
      return setError("ราคาต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป");

    if (item) {
      const ok = await confirm({
        title: "บันทึกการแก้ไข?",
        message: `ข้อมูลของ ${item.name} จะถูกเปลี่ยนตามที่คุณแก้ไข`,
        confirmLabel: "บันทึก",
      });
      if (!ok) return;
    }

    setSaving(true);
    setError("");
    const payload = {
      name: name.trim(),
      category,
      price: amount,
      purchase_channel: channel.trim() || null,
      purchase_date: date,
      note: note.trim() || null,
    };
    try {
      if (item) await updateEquipment(item.id, payload);
      else await createEquipment(payload);
      clearDraft(dk);
      onDone();
    } catch (err) {
      const message = (err as { message?: string })?.message;
      setError(message ? `บันทึกไม่สำเร็จ: ${message}` : "บันทึกไม่สำเร็จ");
      setSaving(false);
    }
  }

  return (
    <>
      <Modal title={item ? "แก้ไขอุปกรณ์" : "เพิ่มอุปกรณ์"} onClose={onCancel}>
        <form onSubmit={handleSubmit} className="space-y-5">
          <Field label="ชื่ออุปกรณ์">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น ไมค์ไลฟ์ XYZ"
              disabled={saving}
            />
          </Field>
          <div className="grid gap-5 md:grid-cols-2">
            <Field
              label="หมวดหมู่"
              hint="เช่น อุปกรณ์ถ่ายทำ อุปกรณ์ตัดต่อ กดเพิ่มหมวดใหม่ได้ในรายการ"
            >
              <OptionSelect
                kind="equipment_category"
                value={category}
                onChange={setCategory}
                placeholder="เลือกหมวดหมู่"
                addLabel="เพิ่มหมวดหมู่ใหม่"
                disabled={saving}
              />
            </Field>
            <Field label="ราคา (บาท)">
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0"
                disabled={saving}
              />
            </Field>
            <Field label="ช่องทางที่ซื้อ">
              <OptionSelect
                kind="purchase_channel"
                value={channel}
                onChange={setChannel}
                placeholder="เลือกช่องทางที่ซื้อ"
                addLabel="เพิ่มช่องทางใหม่"
                disabled={saving}
              />
            </Field>
            <Field label="วันที่ซื้อ">
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={saving}
              />
            </Field>
          </div>
          <Field label="หมายเหตุ (ไม่ใส่ก็ได้)">
            <Textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={saving}
            />
          </Field>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={onCancel}
              disabled={saving}
            >
              ยกเลิก
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "กำลังบันทึก..." : item ? "บันทึกการแก้ไข" : "บันทึก"}
            </Button>
          </div>
        </form>
      </Modal>
      {dialog}
    </>
  );
}