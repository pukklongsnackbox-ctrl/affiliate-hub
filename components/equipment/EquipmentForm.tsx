"use client";

import { useRef, useState } from "react";
import { ImageDown, ShoppingBag, Upload } from "lucide-react";
import { clearDraft, useDiscardDraftOnLeave, useDraft } from "@/lib/draft";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Frame from "@/components/ui/Frame";
import Input from "@/components/ui/Input";
import OptionSelect from "@/components/ui/OptionSelect";
import Textarea from "@/components/ui/Textarea";
import { useConfirm } from "@/components/ui/useConfirm";
import ProductThumb from "@/components/products/ProductThumb";
import PullPicker from "@/components/products/PullPicker";
import { createEquipment, fetchEquipment, formatBaht, updateEquipment, type EquipmentItem } from "@/lib/equipment";
import { savePhotoToDrive } from "@/lib/productImage";
import { resizeImageToDataUrl } from "@/lib/image";
import { fetchProductPreview } from "@/lib/productPreview";
import { createProduct, fetchProducts, updateProduct, type Product } from "@/lib/products";

// id สินค้าที่ผูกกับอุปกรณ์อยู่แล้ว (ไว้กรองรายการให้เลือก)
async function fetchLinkedProductIds(): Promise<Set<string>> {
  const all = await fetchEquipment();
  return new Set(all.map((x) => x.product_id).filter((x): x is string => Boolean(x)));
}

type Props = {
  item?: EquipmentItem; // ถ้ามี = แก้ไข
  onDone: () => void;
  onCancel: () => void;
  page?: boolean; // true = แสดงเต็มหน้า
};

export default function EquipmentForm({ item, onDone, onCancel: cancelProp, page }: Props) {
  const dk = item ? null : "equipment-new";
  const onCancel = () => {
    clearDraft(dk);
    cancelProp();
  };
  useDiscardDraftOnLeave(dk);
  const { confirm, dialog } = useConfirm();
  const [name, setName] = useDraft(dk, "name", item?.name ?? "");
  const [url, setUrl] = useDraft(dk, "url", item?.product_url ?? "");
  const [image, setImage] = useDraft(dk, "image", item?.image_url ?? "");
  const [category, setCategory] = useDraft(dk, "category", item?.category ?? "");
  const [price, setPrice] = useDraft(dk, "price", item ? String(item.price) : "");
  const [channel, setChannel] = useDraft(dk, "channel", item?.purchase_channel ?? "");
  const [date, setDate] = useDraft(dk, "date", item?.purchase_date ?? new Date().toLocaleDateString("en-CA"));
  const [note, setNote] = useDraft(dk, "note", item?.note ?? "");
  const [asProduct, setAsProduct] = useDraft<boolean>(dk, "asProduct", Boolean(item?.product_id));
  const [fetching, setFetching] = useState(false);
  const [imageNote, setImageNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [pickList, setPickList] = useState<Product[] | null>(null); // สินค้าให้เลือกดึง
  const [pulled, setPulled] = useState<Product | null>(null);

  async function openProductPicker() {
    try {
      const [prods, linked] = await Promise.all([fetchProducts(), fetchLinkedProductIds()]);
      setPickList(prods.filter((p) => !linked.has(p.id)));
    } catch {
      setError("โหลดรายการสินค้าไม่สำเร็จ");
    }
  }

  function pullProduct(id: string) {
    const p = pickList?.find((x) => x.id === id);
    if (!p) return;
    setName(p.name);
    setUrl(p.product_url ?? "");
    setImage(p.image_url ?? "");
    if (!price.trim()) setPrice(String(p.sample_cost || ""));
    setAsProduct(true);
    setPulled(p);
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
      setImageNote("ดึงภาพแล้ว");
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
    const amount = Number(price);
    if (!name.trim()) return setError("กรุณาใส่ชื่ออุปกรณ์");
    if (!category) return setError("กรุณาเลือกหมวดหมู่");
    if (!Number.isFinite(amount) || amount < 0) return setError("ราคาต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป");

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
    try {
      // ใช้เป็นสินค้ารีวิวด้วย -> สร้างสินค้าให้เอง (ต้นทุน 0 เพราะนับเป็นเงินลงทุนอุปกรณ์แล้ว ไม่นับซ้ำ)
      let productId = item?.product_id ?? pulled?.id ?? null;
      // ดึงมาจากสินค้า: ต้นทุนสินค้าตั้งเป็น 0 เพราะราคานี้นับเป็นเงินลงทุนอุปกรณ์แล้ว (กันนับซ้ำ)
      if (pulled && !item) {
        try {
          await updateProduct(pulled.id, {
            name: pulled.name,
            brand: pulled.brand,
            platform: pulled.platform,
            price: pulled.price,
            commission_rate: pulled.commission_rate,
            sample_cost: 0,
            product_url: pulled.product_url,
            image_url: pulled.image_url,
          });
        } catch {
          // ไม่เป็นไร
        }
      }
      if (asProduct && !productId) {
        productId = await createProduct({
          name: name.trim(),
          brand: null,
          platform: null,
          price: 0,
          commission_rate: 0,
          sample_cost: 0,
          product_url: url.trim() || null,
          image_url: image || null,
        });
      }
      if (!asProduct) productId = null;

      const payload = {
        name: name.trim(),
        category,
        price: amount,
        purchase_channel: channel.trim() || null,
        purchase_date: date,
        note: note.trim() || null,
        product_url: url.trim() || null,
        image_url: image || null,
        product_id: productId,
      };
      if (item) {
        await updateEquipment(item.id, payload);
        // อุปกรณ์ที่ผูกกับสินค้า: ให้ชื่อ ลิงก์ รูป ของสินค้าเปลี่ยนตามกัน
        if (productId) {
          try {
            const prod = (await fetchProducts()).find((x) => x.id === productId);
            if (prod) {
              await updateProduct(prod.id, {
                name: payload.name,
                brand: prod.brand,
                platform: prod.platform,
                price: prod.price,
                commission_rate: prod.commission_rate,
                sample_cost: prod.sample_cost,
                product_url: payload.product_url,
                image_url: payload.image_url,
              });
            }
          } catch {
            // ซิงก์ไม่สำเร็จก็ไม่เป็นไร อุปกรณ์บันทึกแล้ว
          }
        }
      }
      else await createEquipment(payload);
      if (payload.image_url && payload.image_url !== (item?.image_url ?? null)) savePhotoToDrive(payload.name, payload.image_url);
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
      <Frame page={page} title={item ? "แก้ไขอุปกรณ์" : "เพิ่มอุปกรณ์"} onClose={onCancel}>
        <form onSubmit={handleSubmit} className="space-y-5">
          {!item && (
            <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-white/70 bg-white/50 p-3">
              <Button type="button" variant="secondary" onClick={openProductPicker} disabled={saving}>
                <ShoppingBag className="h-4 w-4" strokeWidth={1.75} />
                ดึงจากสินค้า
              </Button>
              <p className="min-w-0 flex-1 text-xs text-muted">
                {pulled
                  ? `ดึงจาก ${pulled.name} แล้ว ผูกกันให้อัตโนมัติ ต้นทุนสินค้านั้นจะตั้งเป็น 0 กันนับซ้ำ`
                  : "อุปกรณ์ที่เป็นสินค้ารีวิวอยู่แล้ว เลือกจากรายการสินค้าได้เลย ไม่ต้องกรอกใหม่"}
              </p>
            </div>
          )}
          <Field label="ชื่ออุปกรณ์">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น ไมค์ไลฟ์ XYZ"
              disabled={saving}
            />
          </Field>

          <Field label="ลิงก์สินค้า" hint="วางลิงก์แล้วระบบจะดึงรูปมาให้เอง (ไม่ใส่ก็ได้)">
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
            <ProductThumb src={image} alt={name || "อุปกรณ์"} className="h-16 w-16 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted">
                {fetching ? "กำลังดึงรูปจากลิงก์..." : imageNote || (image ? "มีรูปแล้ว" : "ยังไม่มีรูป")}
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
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setImage("");
                      setImageNote("");
                    }}
                  >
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

          <div className="grid gap-5 md:grid-cols-2">
            <Field label="หมวดหมู่" hint="กดเพิ่มหมวดใหม่ได้ในรายการ">
              <OptionSelect
                kind="equipment_category"
                value={category}
                onChange={setCategory}
                placeholder="เลือกหมวดหมู่"
                addLabel="เพิ่มหมวดหมู่ใหม่"
                disabled={saving}
              />
            </Field>
            <Field label="ราคาที่ซื้อ (บาท)">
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
          </div>

          {/* ใช้เป็นสินค้ารีวิวด้วย */}
          <button
            type="button"
            role="switch"
            aria-checked={asProduct}
            onClick={() => setAsProduct(!asProduct)}
            disabled={saving}
            className="flex w-full items-center gap-3 rounded-3xl border border-white/70 bg-white/50 px-4 py-3 text-left"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">ใช้เป็นสินค้ารีวิวด้วย</span>
              <span className="block text-xs text-muted">
                {item?.product_id
                  ? "ผูกกับสินค้ารีวิวแล้ว ชื่อ ลิงก์ และรูปจะเปลี่ยนตามกัน (ปิดเพื่อยกเลิกการผูก)"
                  : "ระบบสร้างสินค้าให้และผูกกันเอง แก้ชื่อ ลิงก์ รูปที่ไหนก็เปลี่ยนตามกัน ราคาไม่ถูกนับซ้ำ"}
              </span>
            </span>
            <span
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${asProduct ? "bg-accent" : "bg-zinc-300"}`}
            >
              <span
                className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${asProduct ? "left-[22px]" : "left-0.5"}`}
              />
            </span>
          </button>

          <details className="rounded-3xl border border-white/70 bg-white/40 p-4">
            <summary className="cursor-pointer list-none text-sm font-medium">
              ตัวเลือกเพิ่มเติม
              <span className="ml-2 font-normal text-muted">ช่องทางที่ซื้อ วันที่ซื้อ หมายเหตุ</span>
            </summary>
            <div className="mt-4 space-y-5">
              <div className="grid gap-5 md:grid-cols-2">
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
                  <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} disabled={saving} />
                </Field>
              </div>
              <Field label="หมายเหตุ">
                <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} disabled={saving} />
              </Field>
            </div>
          </details>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>
              ยกเลิก
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "กำลังบันทึก..." : item ? "บันทึกการแก้ไข" : "บันทึก"}
            </Button>
          </div>
        </form>
      </Frame>
      {pickList && (
        <PullPicker
          title="เลือกสินค้า"
          description="แสดงเฉพาะสินค้าที่ยังไม่ผูกกับอุปกรณ์"
          items={pickList.map((x) => ({ id: x.id, name: x.name, image: x.image_url, sub: `${x.platform ?? "-"} · ซื้อมารีวิว ${formatBaht(x.sample_cost)}` }))}
          emptyText="ไม่มีสินค้าที่ยังไม่ผูกกับอุปกรณ์"
          onPick={pullProduct}
          onClose={() => setPickList(null)}
        />
      )}
      {dialog}
    </>
  );
}