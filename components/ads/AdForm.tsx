"use client";

import { useState } from "react";
import { clearDraft, useDraft } from "@/lib/draft";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { useConfirm } from "@/components/ui/useConfirm";
import { PLATFORMS } from "@/config/settings";
import { createAd, updateAd, type Ad } from "@/lib/ads";
import type { Clip } from "@/lib/clips";

type Props = {
  ad?: Ad;
  clips: Clip[];
  presetClipId?: string;
  onDone: () => void;
  onCancel: () => void;
};

export default function AdForm({ ad, clips, presetClipId, onDone, onCancel: cancelProp }: Props) {
  const dk = ad ? null : "ad-new";
  const onCancel = () => {
    clearDraft(dk);
    cancelProp();
  };
  const { confirm, dialog } = useConfirm();
  const [clipId, setClipId] = useDraft(dk, "clipId", ad?.clip_id ?? presetClipId ?? "");
  const [platform, setPlatform] = useDraft<string>(dk, "platform", ad?.platform ?? PLATFORMS[0]);
  const [date, setDate] = useDraft(dk, "date", 
    ad?.start_date ?? new Date().toLocaleDateString("en-CA")
  );
  const [budget, setBudget] = useDraft(dk, "budget", ad ? String(ad.budget) : "");
  const [impressions, setImpressions] = useDraft(dk, "impressions", ad ? String(ad.impressions) : "");
  const [clicks, setClicks] = useDraft(dk, "clicks", ad ? String(ad.clicks) : "");
  const [orders, setOrders] = useDraft(dk, "orders", ad ? String(ad.orders) : "");
  const [sales, setSales] = useDraft(dk, "sales", ad ? String(ad.sales_amount) : "");
  const [note, setNote] = useDraft(dk, "note", ad?.note ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!clipId) return setError("กรุณาเลือกคลิปที่ยิงแอด");
    const num = (v: string) => Number(v) || 0;
    if ([budget, impressions, clicks, orders, sales].some((v) => num(v) < 0))
      return setError("ตัวเลขต้องไม่ติดลบ");

    if (ad) {
      const ok = await confirm({
        title: "บันทึกการแก้ไข?",
        message: "ข้อมูลแอดรายการนี้จะถูกเปลี่ยนตามที่คุณแก้ไข",
        confirmLabel: "บันทึก",
      });
      if (!ok) return;
    }

    setSaving(true);
    setError("");
    const payload = {
      clip_id: clipId,
      platform,
      start_date: date,
      budget: num(budget),
      impressions: Math.floor(num(impressions)),
      clicks: Math.floor(num(clicks)),
      orders: Math.floor(num(orders)),
      sales_amount: num(sales),
      note: note.trim() || null,
    };
    try {
      if (ad) await updateAd(ad.id, payload);
      else await createAd(payload);
      clearDraft(dk);
      onDone();
    } catch (err) {
      const message = (err as { message?: string })?.message;
      setError(message ? `บันทึกไม่สำเร็จ: ${message}` : "บันทึกไม่สำเร็จ");
      setSaving(false);
    }
  }

  const numField = (
    label: string,
    value: string,
    set: (v: string) => void,
    hint?: string
  ) => (
    <Field label={label} hint={hint}>
      <Input
        type="number"
        inputMode="decimal"
        min="0"
        step="any"
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder="0"
        disabled={saving}
      />
    </Field>
  );

  return (
    <>
      <Modal title={ad ? "แก้ไขข้อมูลแอด" : "บันทึกการยิงแอด"} description="ตัวเลขดูได้จากหน้าจัดการแอดของแพลตฟอร์ม กรอกเท่าที่มีก็ได้ แล้วกลับมาแก้ทีหลัง" onClose={onCancel}>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="คลิปที่ยิงแอด">
              <Select
                value={clipId}
                onChange={(e) => setClipId(e.target.value)}
                disabled={saving}
              >
                <option value="">เลือกคลิป</option>
                {clips.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                    {c.description ? ` – ${c.description}` : ""}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="แพลตฟอร์มที่ยิง">
              <Select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                disabled={saving}
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="วันที่เริ่มยิง">
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={saving}
              />
            </Field>
            {numField("งบที่ใช้ (บาท)", budget, setBudget, "ค่าแอดที่จ่ายไปทั้งหมด")}
            {numField("การมองเห็น (ครั้ง)", impressions, setImpressions, "มีคนเห็นแอดกี่ครั้ง")}
            {numField("จำนวนคลิก", clicks, setClicks, "มีคนกดกี่ครั้ง")}
            {numField("ออเดอร์ที่ได้", orders, setOrders)}
            {numField("ยอดขายที่ได้ (บาท)", sales, setSales)}
          </div>

          <Field label="หมายเหตุ (ไม่ใส่ก็ได้)">
            <Textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ยิงกลุ่มผู้หญิง 25–34 ปี"
              disabled={saving}
            />
          </Field>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>
              ยกเลิก
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "กำลังบันทึก..." : ad ? "บันทึกการแก้ไข" : "บันทึก"}
            </Button>
          </div>
        </form>
      </Modal>
      {dialog}
    </>
  );
}