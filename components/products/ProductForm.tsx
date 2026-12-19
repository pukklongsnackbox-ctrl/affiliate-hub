"use client";

import { useRef, useState } from "react";
import { ImageDown, Upload } from "lucide-react";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import OptionSelect from "@/components/ui/OptionSelect";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import { useConfirm } from "@/components/ui/useConfirm";
import { PLATFORMS } from "@/config/settings";
import ProductThumb from "@/components/products/ProductThumb";
import { resizeImageToDataUrl } from "@/lib/image";
import { fetchProductPreview } from "@/lib/productPreview";
import {
  commissionPerUnit,
  createProduct,
  updateProduct,
  type Product,
} from "@/lib/products";
import { formatBaht } from "@/lib/equipment";

type Props = {
  product?: Product;
  onDone: (createdId?: string) => void;
  onCancel: () => void;
};

export default function ProductForm({ product, onDone, onCancel }: Props) {
  const { confirm, dialog } = useConfirm();
  const [name, setName] = useState(product?.name ?? "");
  const [brand, setBrand] = useState(product?.brand ?? "");
  const [platform, setPlatform] = useState(product?.platform ?? "");
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [rate, setRate] = useState(
    product ? String(product.commission_rate) : ""
  );
  const [sampleCost, setSampleCost] = useState(
    product ? String(product.sample_cost) : ""
  );
  const [url, setUrl] = useState(product?.product_url ?? "");
  const [image, setImage] = useState(product?.image_url ?? "");
  const [fetching, setFetching] = useState(false);
  const [imageNote, setImageNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const priceN = Number(price) || 0;
  const rateN = Number(rate) || 0;

  async function pullFromLink() {
    const link = url.trim();
    if (!link) return setImageNote("วางลิงก์สินค้าในช่องก่อน");
    setFetching(true);
    setImageNote("");
    const result = await fetchProductPreview(link);
    setFetching(false);
    if (result.image) {
      setImage(result.image);
      if (!name.trim() && result.title) setName(result.title);
      setImageNote("ดึงภาพสินค้าแล้ว");
    } else {
      setImageNote(result.error ?? "ดึงภาพไม่สำเร็จ");
    }
  }

  async function pickFile(file: File) {
    try {
      setImage(await resizeImageToDataUrl(file));
      setImageNote("ใช้รูปที่เลือกแล้ว");
    } catch (err) {
      setImageNote(err instanceof Error ? err.message : "เปิดรูปไม่สำเร็จ");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("กรุณาใส่ชื่อสินค้า");
    if (priceN < 0 || rateN < 0 || rateN > 100)
      return setError("ราคาต้องไม่ติดลบ และค่าคอมต้องอยู่ระหว่าง 0–100%");

    if (product) {
      const ok = await confirm({
        title: "บันทึกการแก้ไข?",
        message: `ข้อมูลของ ${product.name} จะถูกเปลี่ยนตามที่คุณแก้ไข`,
        confirmLabel: "บันทึก",
      });
      if (!ok) return;
    }

    setSaving(true);
    setError("");
    const payload = {
      name: name.trim(),
      brand: brand || null,
      platform: platform || null,
      price: priceN,
      commission_rate: rateN,
      sample_cost: Number(sampleCost) || 0,
      product_url: url.trim() || null,
      image_url: image || null,
    };
    try {
      if (product) {
        await updateProduct(product.id, payload);
        onDone();
      } else {
        const id = await createProduct(payload);
        onDone(id);
      }
    } catch (err) {
      const message = (err as { message?: string })?.message;
      setError(message ? `บันทึกไม่สำเร็จ: ${message}` : "บันทึกไม่สำเร็จ");
      setSaving(false);
    }
  }

  return (
    <>
      <Modal title={product ? "แก้ไขสินค้า" : "เพิ่มสินค้ารีวิว"} onClose={onCancel}>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="flex items-start gap-4 rounded-3xl border border-white/70 bg-white/50 p-4">
            <ProductThumb src={image} alt={name || "สินค้า"} className="h-24 w-24" />
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-sm font-medium">ภาพสินค้า</p>
              <p className="text-xs text-muted">
                วางลิงก์สินค้าในช่อง "ลิงก์สินค้า" ด้านล่าง แล้วกดดึงภาพ หรือเลือกรูปจากเครื่อง
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" onClick={pullFromLink} disabled={fetching || saving}>
                  <ImageDown className="h-4 w-4" strokeWidth={1.75} />
                  {fetching ? "กำลังดึง..." : "ดึงภาพจากลิงก์"}
                </Button>
                <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} disabled={saving}>
                  <Upload className="h-4 w-4" strokeWidth={1.75} />
                  เลือกรูป
                </Button>
                {image && (
                  <Button type="button" variant="secondary" onClick={() => { setImage(""); setImageNote(""); }}>
                    ลบภาพ
                  </Button>
                )}
              </div>
              {imageNote && <p className="text-xs text-muted">{imageNote}</p>}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  e.target.value = "";
                  if (picked) pickFile(picked);
                }}
              />
            </div>
          </div>

          <Field label="ชื่อสินค้า">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น หูฟังบลูทูธ รุ่น X1"
              disabled={saving}
            />
          </Field>

          <div className="grid gap-5 md:grid-cols-2">
            <Field label="แบรนด์" hint="เลือกจากรายการ หรือเพิ่มแบรนด์ใหม่">
              <OptionSelect
                kind="brand"
                value={brand}
                onChange={setBrand}
                placeholder="เลือกแบรนด์"
                addLabel="เพิ่มแบรนด์ใหม่"
                disabled={saving}
              />
            </Field>
            <Field label="แพลตฟอร์มที่ขาย">
              <Select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                disabled={saving}
              >
                <option value="">เลือกแพลตฟอร์ม</option>
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="ราคาสินค้า (บาท)">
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
            <Field
              label="ค่าคอมมิชชั่น (%)"
              hint={
                priceN > 0 && rateN > 0
                  ? `ขายได้ 1 ชิ้น ได้ค่าคอมประมาณ ${formatBaht(
                      commissionPerUnit({ price: priceN, commission_rate: rateN })
                    )}`
                  : undefined
              }
            >
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                step="any"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                placeholder="เช่น 8"
                disabled={saving}
              />
            </Field>
            <Field
              label="ต้นทุนที่ซื้อมารีวิว (บาท)"
              hint="ถ้าได้สินค้ามาฟรีใส่ 0 ระบบจะนำไปหักในกำไร/ขาดทุน"
            >
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={sampleCost}
                onChange={(e) => setSampleCost(e.target.value)}
                placeholder="0"
                disabled={saving}
              />
            </Field>
            <Field label="ลิงก์สินค้า (ไม่ใส่ก็ได้)">
              <Input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onBlur={() => {
                  if (!image && url.trim() && !fetching) pullFromLink();
                }}
                placeholder="https://..."
                disabled={saving}
              />
            </Field>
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
              {saving ? "กำลังบันทึก..." : product ? "บันทึกการแก้ไข" : "บันทึก"}
            </Button>
          </div>
        </form>
      </Modal>
      {dialog}
    </>
  );
}