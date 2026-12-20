"use client";

import { useState } from "react";
import { clearDraft, useDraft } from "@/lib/draft";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import { useConfirm } from "@/components/ui/useConfirm";
import { PLATFORMS } from "@/config/settings";
import type { Clip } from "@/lib/clips";
import { formatBaht } from "@/lib/equipment";
import type { Product } from "@/lib/products";
import { createSale, updateSale, type Sale } from "@/lib/sales";

type Props = {
  sale?: Sale;
  clips: Clip[];
  products: Product[];
  onDone: () => void;
  onCancel: () => void;
};

export default function SaleForm({
  sale,
  clips,
  products,
  onDone,
  onCancel: cancelProp,
}: Props) {
  const { confirm, dialog } = useConfirm();
  const dk = sale ? null : "sale-new";
  const onCancel = () => {
    clearDraft(dk);
    cancelProp();
  };
  const [clipId, setClipId] = useDraft(dk, "clipId", sale?.clip_id ?? "");
  const [productId, setProductId] = useDraft(dk, "productId", sale?.product_id ?? "");
  const [platform, setPlatform] = useDraft(dk, "platform", sale?.platform ?? PLATFORMS[0]);
  const [date, setDate] = useDraft(dk, "date", 
    sale?.order_date ?? new Date().toLocaleDateString("en-CA")
  );
  const [orders, setOrders] = useDraft(dk, "orders", sale ? String(sale.orders) : "1");
  const [amount, setAmount] = useDraft(dk, "amount", sale ? String(sale.sales_amount) : "");
  const [commission, setCommission] = useDraft(dk, "commission", 
    sale ? String(sale.commission_amount) : ""
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const product = products.find((p) => p.id === productId);
  const suggestion =
    product && Number(amount) > 0
      ? Math.round(Number(amount) * product.commission_rate) / 100
      : 0;

  function pickClip(id: string) {
    setClipId(id);
    const clip = clips.find((c) => c.id === id);
    if (clip?.product_id && !productId) setProductId(clip.product_id);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const ordersN = Math.floor(Number(orders));
    const amountN = Number(amount) || 0;
    const commissionN = Number(commission) || 0;
    if (!date) return setError("กรุณาเลือกวันที่");
    if (!(ordersN >= 0) || amountN < 0 || commissionN < 0)
      return setError("จำนวนและเงินต้องไม่ติดลบ");

    if (sale) {
      const ok = await confirm({
        title: "บันทึกการแก้ไข?",
        message: "ข้อมูลยอดขายรายการนี้จะถูกเปลี่ยนตามที่คุณแก้ไข",
        confirmLabel: "บันทึก",
      });
      if (!ok) return;
    }

    setSaving(true);
    setError("");
    const payload = {
      clip_id: clipId || null,
      product_id: productId || null,
      platform: platform || null,
      order_date: date,
      orders: ordersN,
      sales_amount: amountN,
      commission_amount: commissionN,
    };
    try {
      if (sale) await updateSale(sale.id, payload);
      else await createSale(payload);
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
      <Modal title={sale ? "แก้ไขยอดขาย" : "เพิ่มยอดขายเอง"} onClose={onCancel}>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="คลิปที่ทำให้เกิดยอดขาย" hint="ผูกกับคลิปเพื่อดูว่าคลิปไหนทำเงิน">
              <Select
                value={clipId}
                onChange={(e) => pickClip(e.target.value)}
                disabled={saving}
              >
                <option value="">ไม่ผูกกับคลิป</option>
                {clips.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                    {c.description ? ` – ${c.description}` : ""}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="สินค้า">
              <Select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                disabled={saving}
              >
                <option value="">ไม่ระบุสินค้า</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="แพลตฟอร์ม">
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
            <Field label="วันที่ขาย">
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={saving}
              />
            </Field>
            <Field label="จำนวนออเดอร์">
              <Input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={orders}
                onChange={(e) => setOrders(e.target.value)}
                disabled={saving}
              />
            </Field>
            <Field label="ยอดขายรวม (บาท)">
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                disabled={saving}
              />
            </Field>
          </div>

          <div>
            <Field label="ค่าคอมมิชชั่นที่ได้ (บาท)">
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={commission}
                onChange={(e) => setCommission(e.target.value)}
                placeholder="0"
                disabled={saving}
              />
            </Field>
            {suggestion > 0 && !commission && (
              <button
                type="button"
                onClick={() => setCommission(String(suggestion))}
                className="mt-2 text-xs text-accent hover:underline"
              >
                ใช้ค่าประมาณ {formatBaht(suggestion)} (จากค่าคอม{" "}
                {product?.commission_rate}%)
              </button>
            )}
          </div>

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
              {saving ? "กำลังบันทึก..." : sale ? "บันทึกการแก้ไข" : "บันทึก"}
            </Button>
          </div>
        </form>
      </Modal>
      {dialog}
    </>
  );
}