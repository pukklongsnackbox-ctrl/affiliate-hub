"use client";

import { useRef, useState } from "react";
import { clearDraft, useDraft } from "@/lib/draft";
import { ImageDown, Upload, Wrench } from "lucide-react";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import OptionSelect from "@/components/ui/OptionSelect";
import Frame from "@/components/ui/Frame";
import PullPicker from "@/components/products/PullPicker";
import Select from "@/components/ui/Select";
import { useConfirm } from "@/components/ui/useConfirm";
import { PLATFORMS } from "@/config/settings";
import ProductThumb from "@/components/products/ProductThumb";
import { resizeImageToDataUrl } from "@/lib/image";
import { fetchProductPreview } from "@/lib/productPreview";
import { fetchEquipment, formatBaht, updateEquipment, type EquipmentItem } from "@/lib/equipment";
import { savePhotoToDrive } from "@/lib/productImage";
import {
  createProduct,
  updateProduct,
  type Product,
} from "@/lib/products";

type Props = {
  product?: Product;
  onDone: (createdId?: string) => void;
  onCancel: () => void;
  page?: boolean; // true = แสดงเต็มหน้า
};

export default function ProductForm({ product, onDone, onCancel: cancelProp, page }: Props) {
  const dk = product ? null : "product-new"; // เก็บฉบับร่างเฉพาะตอนเพิ่มใหม่
  const onCancel = () => {
    clearDraft(dk);
    cancelProp();
  };
  const { confirm, dialog } = useConfirm();
  const [name, setName] = useDraft(dk, "name", product?.name ?? "");
  const [brand, setBrand] = useDraft(dk, "brand", product?.brand ?? "");
  const [platform, setPlatform] = useDraft(dk, "platform", product?.platform ?? PLATFORMS[0]);
  const [sampleCost, setSampleCost] = useDraft(dk, "sampleCost", 
    product ? String(product.sample_cost) : ""
  );
  const [url, setUrl] = useDraft(dk, "url", product?.product_url ?? "");
  const [image, setImage] = useDraft(dk, "image", product?.image_url ?? "");
  const [fetching, setFetching] = useState(false);
  const [imageNote, setImageNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [pickList, setPickList] = useState<EquipmentItem[] | null>(null); // รายการอุปกรณ์ให้เลือกดึง
  const [pulled, setPulled] = useState<EquipmentItem | null>(null);

  async function openEquipPicker() {
    try {
      const all = await fetchEquipment();
      setPickList(all.filter((x) => !x.product_id));
    } catch {
      setError("โหลดรายการอุปกรณ์ไม่สำเร็จ");
    }
  }

  function pullEquip(id: string) {
    const eq = pickList?.find((x) => x.id === id);
    if (!eq) return;
    setName(eq.name);
    setUrl(eq.product_url ?? "");
    setImage(eq.image_url ?? "");
    setSampleCost("0"); // ราคานับเป็นเงินลงทุนอุปกรณ์แล้ว กันนับซ้ำ
    setPulled(eq);
    setPickList(null);
  }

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
    if (Number(sampleCost) < 0) return setError("ต้นทุนต้องไม่ติดลบ");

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
      // ราคาและ % ค่าคอมไม่ต้องกรอกแล้ว (ค่าคอมจริงมาจากไฟล์ยอดขาย) เก็บค่าเดิมไว้ถ้ามี
      price: product?.price ?? 0,
      commission_rate: product?.commission_rate ?? 0,
      sample_cost: Number(sampleCost) || 0,
      product_url: url.trim() || null,
      image_url: image || null,
    };
    try {
      if (product) {
        await updateProduct(product.id, payload);
        // ถ้าสินค้านี้ผูกกับอุปกรณ์ ให้ชื่อ ลิงก์ รูป เปลี่ยนตามกัน
        try {
          const eq = (await fetchEquipment()).find((x) => x.product_id === product.id);
          if (eq) {
            await updateEquipment(eq.id, {
              name: payload.name,
              category: eq.category,
              price: eq.price,
              purchase_channel: eq.purchase_channel,
              purchase_date: eq.purchase_date,
              note: eq.note,
              product_url: payload.product_url,
              image_url: payload.image_url,
              product_id: eq.product_id,
            });
          }
        } catch {
          // ซิงก์ไม่สำเร็จก็ไม่เป็นไร ข้อมูลสินค้าบันทึกแล้ว
        }
        if (payload.image_url && payload.image_url !== product.image_url) savePhotoToDrive(payload.name, payload.image_url);
        onDone();
      } else {
        const id = await createProduct(payload);
        // ดึงมาจากอุปกรณ์ -> ผูกกับอุปกรณ์ชิ้นนั้นให้เลย
        if (pulled) {
          try {
            await updateEquipment(pulled.id, {
              name: pulled.name,
              category: pulled.category,
              price: pulled.price,
              purchase_channel: pulled.purchase_channel,
              purchase_date: pulled.purchase_date,
              note: pulled.note,
              product_url: pulled.product_url,
              image_url: pulled.image_url,
              product_id: id,
            });
          } catch {
            // ผูกไม่สำเร็จก็ไม่เป็นไร สินค้าบันทึกแล้ว
          }
        }
        if (payload.image_url) savePhotoToDrive(payload.name, payload.image_url);
        clearDraft(dk);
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
      <Frame page={page} title={product ? "แก้ไขสินค้า" : "เพิ่มสินค้ารีวิว"} onClose={onCancel}>
        <form onSubmit={handleSubmit} className="space-y-5">
          {!product && (
            <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-white/70 bg-white/50 p-3">
              <Button type="button" variant="secondary" onClick={openEquipPicker} disabled={saving}>
                <Wrench className="h-4 w-4" strokeWidth={1.75} />
                ดึงจากอุปกรณ์
              </Button>
              <p className="min-w-0 flex-1 text-xs text-muted">
                {pulled
                  ? `ดึงจาก ${pulled.name} (${formatBaht(pulled.price)}) แล้ว ผูกกันให้อัตโนมัติ ราคานับเป็นเงินลงทุนอุปกรณ์ ไม่นับซ้ำ`
                  : "สินค้าที่เป็นอุปกรณ์ด้วย เลือกจากรายการอุปกรณ์ได้เลย ไม่ต้องกรอกใหม่"}
              </p>
            </div>
          )}

          <Field label="ชื่อสินค้า">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น แผ่นปูโต๊ะหนัง PU"
              disabled={saving}
            />
          </Field>

          <Field label="ลิงก์สินค้า" hint="วางลิงก์แล้วระบบจะดึงรูปสินค้ามาให้เอง (ไม่ใส่ก็ได้)">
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

          <div className="flex items-center gap-4 rounded-3xl border border-white/70 bg-white/50 p-3">
            <ProductThumb src={image} alt={name || "สินค้า"} className="h-16 w-16 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted">
                {fetching ? "กำลังดึงรูปจากลิงก์..." : imageNote || (image ? "มีรูปสินค้าแล้ว" : "ยังไม่มีรูปสินค้า")}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" variant="secondary" onClick={pullFromLink} disabled={fetching || saving}>
                  <ImageDown className="h-4 w-4" strokeWidth={1.75} />
                  ดึงรูป
                </Button>
                <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} disabled={saving}>
                  <Upload className="h-4 w-4" strokeWidth={1.75} />
                  เลือกรูปเอง
                </Button>
                {image && (
                  <Button type="button" variant="secondary" onClick={() => { setImage(""); setImageNote(""); }}>
                    ลบรูป
                  </Button>
                )}
              </div>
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

          <Field
            label="ซื้อสินค้ามารีวิวราคากี่บาท"
            hint="ถ้าได้สินค้ามาฟรีใส่ 0 หรือเว้นว่าง ระบบนำไปหักในกำไร/ขาดทุน ส่วนค่าคอมและยอดขายมาจากไฟล์ยอดขายเอง"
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

          <details className="rounded-3xl border border-white/70 bg-white/40 p-4">
            <summary className="cursor-pointer list-none text-sm font-medium">
              ตัวเลือกเพิ่มเติม
              <span className="ml-2 font-normal text-muted">แบรนด์ แพลตฟอร์ม</span>
            </summary>
            <div className="mt-4 grid gap-5 md:grid-cols-2">
              <Field label="แบรนด์">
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
                <Select value={platform} onChange={(e) => setPlatform(e.target.value)} disabled={saving}>
                  <option value="">เลือกแพลตฟอร์ม</option>
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </details>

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
      </Frame>
      {pickList && (
        <PullPicker
          title="เลือกอุปกรณ์"
          description="แสดงเฉพาะอุปกรณ์ที่ยังไม่ผูกกับสินค้า"
          items={pickList.map((x) => ({ id: x.id, name: x.name, image: x.image_url, sub: `${x.category} · ${formatBaht(x.price)}` }))}
          emptyText="ไม่มีอุปกรณ์ที่ยังไม่ผูกกับสินค้า"
          onPick={pullEquip}
          onClose={() => setPickList(null)}
        />
      )}
      {dialog}
    </>
  );
}