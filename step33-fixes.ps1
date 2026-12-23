# Affiliate Hub - Step 33: fix stuck popups, product-as-equipment switch, fresh add forms, footage link removed, to-do confirmations
# Run this inside the affiliate-hub folder (same level as package.json)

$ErrorActionPreference = "Stop"

if (-not (Test-Path "package.json")) {
  Write-Host "ERROR: package.json not found. Run this script inside the affiliate-hub folder." -ForegroundColor Red
  exit 1
}
if (-not ((Test-Path "lib/specialDays.ts") -and (Test-Path "lib/fetchCache.ts"))) {
  Write-Host "ERROR: Step 32 not found. Run step32 first." -ForegroundColor Red
  exit 1
}

function Write-ProjectFile {
  param([string]$Path, [string]$Content)
  $full = Join-Path (Get-Location) $Path
  $dir = Split-Path $full -Parent
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  $utf8NoBom = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::WriteAllText($full, $Content, $utf8NoBom)
  Write-Host ("created: " + $Path) -ForegroundColor Green
}

# ---------- components/equipment/EquipmentForm.tsx ----------
Write-ProjectFile "components/equipment/EquipmentForm.tsx" @'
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
'@

# ---------- components/footage/FootageUploadModal.tsx ----------
Write-ProjectFile "components/footage/FootageUploadModal.tsx" @'
"use client";

import { useRef, useState } from "react";
import { Film, Plus, Upload, X } from "lucide-react";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import Frame from "@/components/ui/Frame";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import ProductForm from "@/components/products/ProductForm";
import ProductThumb from "@/components/products/ProductThumb";
import { FOOTAGE_STATUSES, FOOTAGE_TAGS } from "@/config/footage";
import { formatSize } from "@/lib/footage";
import { isVideoOrImage } from "@/lib/mime";
import { uploadFootageFile } from "@/lib/footageUpload";
import type { Product } from "@/lib/products";
import { enqueueUploads } from "@/lib/uploadQueue";

type Props = {
  products: Product[];
  presetProductId?: string;
  reloadProducts: () => Promise<void>;
  onCancel: () => void;
  onQueued: (message: string, productId?: string) => void;
  page?: boolean; // true = แสดงเต็มหน้า
};

const NEW = "__new__";
const today = () => new Date().toLocaleDateString("en-CA");

export default function FootageUploadModal({
  products,
  presetProductId,
  reloadProducts,
  onCancel,
  onQueued,
  page,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [productId, setProductId] = useState(presetProductId ?? products[0]?.id ?? "");
  const [creating, setCreating] = useState(products.length === 0);
  const [date, setDate] = useState(today());
  const [note, setNote] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [status, setStatus] = useState<string>(FOOTAGE_STATUSES[0]);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");

  const product = products.find((p) => p.id === productId);

  // เลือก "สินค้าใหม่" -> เปิดฟอร์มสินค้าเต็ม (ข้อมูลครบเหมือนหน้าสินค้า) แล้วกลับมาที่นี่
  if (creating) {
    return (
      <ProductForm
        onCancel={() => {
          setCreating(false);
          if (products.length === 0) onCancel();
        }}
        onDone={async (id) => {
          await reloadProducts();
          if (id) setProductId(id);
          setCreating(false);
        }}
      />
    );
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    const picked = Array.from(list).filter(isVideoOrImage);
    if (picked.length < list.length) setError("บางไฟล์ไม่ใช่ภาพหรือวิดีโอ จึงไม่ถูกเพิ่ม");
    setFiles((cur) => [...cur, ...picked]);
  }

  function handleStart() {
    setError("");
    if (!product) {
      setError("กรุณาเลือกสินค้า");
      return;
    }
    if (files.length === 0) {
      setError("กรุณาเลือกไฟล์ฟุตเทจอย่างน้อย 1 ไฟล์");
      return;
    }
    const meta = {
      productId: product.id,
      productName: product.name,
      shootDate: date,
      tags,
      status,
      note: note.trim() || null,
      linkUrl: product.product_url || null,
    };
    enqueueUploads(
      files.map((file) => ({
        label: `${product.name} · ${file.name}`,
        run: (onProgress) => uploadFootageFile(file, meta, onProgress),
      }))
    );
    onQueued(
      `เริ่มอัปโหลด ${files.length} ไฟล์เบื้องหลังแล้ว ดูความคืบหน้าได้ที่ปุ่มมุมขวาล่าง (อย่าปิดแท็บเบราว์เซอร์จนกว่าจะเสร็จ)`,
      product.id
    );
  }

  return (
    <Frame
      page={page}
      title="อัปโหลดฟุตเทจ"
      description="กดอัปโหลดแล้วปิดหน้านี้ได้เลย ระบบอัปโหลดต่อเบื้องหลัง จัดเข้าโฟลเดอร์ ฟุตเทจ / สินค้า / วันที่ ใน Drive ให้เอง"
      onClose={onCancel}
      wide
    >
      <div className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="สินค้า">
            <div className="flex items-center gap-3">
              <ProductThumb src={product?.image_url} alt={product?.name ?? "สินค้า"} className="h-11 w-11 shrink-0 rounded-2xl" />
              <Select
                value={productId}
                onChange={(e) => {
                  if (e.target.value === NEW) setCreating(true);
                  else setProductId(e.target.value);
                }}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
                <option value={NEW}>+ สินค้าใหม่ (กรอกข้อมูลสินค้าครบ)</option>
              </Select>
            </div>
          </Field>
          <Field label="วันที่ถ่าย" hint="ใช้เป็นชื่อโฟลเดอร์ย่อย">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="สถานะ">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              {FOOTAGE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {product && (
          <p className="rounded-2xl bg-white/50 px-4 py-2.5 text-xs text-muted">
            ซื้อมารีวิว {product.sample_cost} บาท · แก้ไขข้อมูลสินค้าได้ในหน้าสินค้า
          </p>
        )}

        <div>
          <span className="mb-1.5 block text-sm font-medium">แท็กช็อต (ใช้กับทุกไฟล์ในครั้งนี้)</span>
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

        <Field label="โน้ต">
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น ถ่ายหน้าต่างแสงธรรมชาติ / เทคที่ 2 ดีสุด" />
        </Field>

        <input
          ref={inputRef}
          type="file"
          // ไม่ใส่ accept ตั้งใจ: ถ้าใส่ iPhone จะแปลง HEIC/วิดีโอทุกไฟล์ก่อนส่ง ทำให้ช้ามาก
          multiple
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex w-full flex-col items-center gap-2 rounded-3xl border border-dashed border-accent/40 bg-white/40 px-6 py-8 text-sm text-muted transition hover:bg-white/70"
        >
          <Upload className="h-6 w-6 text-accent" strokeWidth={1.75} />
          กดเพื่อเลือกไฟล์ฟุตเทจ (เลือกได้หลายไฟล์ เพิ่มทีหลังได้)
        </button>

        {files.length > 0 && (
          <ul className="space-y-2">
            {files.map((f, i) => (
              <li key={i} className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/50 px-4 py-3 text-sm">
                <Film className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="shrink-0 text-xs text-muted">{formatSize(f.size)}</span>
                <button
                  type="button"
                  aria-label="เอาไฟล์นี้ออก"
                  onClick={() => setFiles((cur) => cur.filter((_, idx) => idx !== i))}
                  className="rounded-full p-1 text-muted hover:bg-white hover:text-ink"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex flex-wrap justify-between gap-3">
          <Button variant="secondary" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            เพิ่มสินค้าใหม่
          </Button>
          <div className="flex gap-3">
            <Button variant="secondary" onClick={onCancel}>
              ยกเลิก
            </Button>
            <Button onClick={handleStart} disabled={files.length === 0}>
              เริ่มอัปโหลด {files.length > 0 ? `${files.length} ไฟล์` : ""}
            </Button>
          </div>
        </div>
      </div>
    </Frame>
  );
}
'@

# ---------- components/posts/DayModal.tsx ----------
Write-ProjectFile "components/posts/DayModal.tsx" @'
"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Clock, Pencil, Plus, Trash2, X } from "lucide-react";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import CoverImage from "@/components/posts/CoverImage";
import StatusBadge from "@/components/posts/StatusBadge";
import { useConfirm } from "@/components/ui/useConfirm";
import type { Clip } from "@/lib/clips";
import { formatDate } from "@/lib/format";
import { specialDaysOn } from "@/lib/specialDays";
import {
  DEFAULT_TODO_CATEGORIES,
  TODO_COLORS,
  createTodo,
  setCategoryColor,
  setTodoDone,
  todoColor,
  todoEnd,
  trashTodo,
  updateTodo,
  type Todo,
} from "@/lib/todos";

type Props = {
  dayKey: string; // YYYY-MM-DD
  dateLabel: string;
  clips: Clip[];
  todos: Todo[]; // To do ที่ครอบคลุมวันนี้
  allTodos: Todo[]; // ทั้งหมด (ไว้ดูหมวดหมู่/สีที่เคยสร้าง)
  onClose: () => void;
  onOpenClip: (id: string) => void;
  onTodosChanged: () => void;
};

const NEW_CAT = "__new__";

const clipTime = (c: Clip) => (c.publish_at ? new Date(c.publish_at).toTimeString().slice(0, 5) : "");

const field =
  "w-full rounded-2xl border border-white/70 bg-white/70 px-4 py-3 text-sm outline-none placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent/10";

function TimeLabel({ time }: { time: string }) {
  return (
    <span className="w-14 shrink-0 text-xs text-muted">
      {time ? (
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3" strokeWidth={1.75} />
          {time}
        </span>
      ) : (
        "ทั้งวัน"
      )}
    </span>
  );
}

// หน้าเต็มจอของวันที่เลือก: ดูตารางวันนี้ (To do + คลิป) กดปุ่มเพิ่มแล้วค่อยเปิดหน้าเพิ่ม/แก้ไข
export default function DayModal({ dayKey, dateLabel, clips, todos, allTodos, onClose, onOpenClip, onTodosChanged }: Props) {
  const { confirm, dialog } = useConfirm();
  const [mode, setMode] = useState<"list" | "form">("list");
  const [editing, setEditing] = useState<Todo | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(DEFAULT_TODO_CATEGORIES[0]);
  const [color, setColor] = useState<string>("");
  const [addingCat, setAddingCat] = useState(false);
  const [newCat, setNewCat] = useState("");
  const [time, setTime] = useState("");
  const [untilOn, setUntilOn] = useState(false);
  const [until, setUntil] = useState(dayKey);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (mode === "form") setMode("list");
      else onClose();
    }
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose, mode]);

  const categories = useMemo(() => {
    const used = allTodos.map((t) => t.category).filter((c): c is string => Boolean(c));
    return Array.from(new Set([...DEFAULT_TODO_CATEGORIES, ...used]));
  }, [allTodos]);

  // สีปัจจุบันของหมวด (จาก To do ที่เคยตั้งไว้ ถ้าไม่มีให้ระบบกำหนด)
  const colorOfCategory = (cat: string) =>
    todoColor(allTodos.find((t) => t.category === cat && t.color)?.color, cat).key as string;

  const sortedTodos = useMemo(
    () => [...todos].sort((a, b) => (a.start_time ?? "").localeCompare(b.start_time ?? "")),
    [todos]
  );
  const sortedClips = useMemo(
    () => [...clips].sort((a, b) => clipTime(a).localeCompare(clipTime(b))),
    [clips]
  );
  const specials = specialDaysOn(dayKey);

  function openForm(t?: Todo) {
    setError("");
    setAddingCat(false);
    setNewCat("");
    if (t) {
      setEditing(t);
      setTitle(t.title);
      const cat = t.category ?? DEFAULT_TODO_CATEGORIES[0];
      setCategory(cat);
      setColor(todoColor(t.color, cat).key);
      setTime(t.start_time ?? "");
      setUntilOn(todoEnd(t) !== t.start_date);
      setUntil(todoEnd(t));
    } else {
      setEditing(null);
      setTitle("");
      setCategory(DEFAULT_TODO_CATEGORIES[0]);
      setColor(colorOfCategory(DEFAULT_TODO_CATEGORIES[0]));
      setTime("");
      setUntilOn(false);
      setUntil(dayKey);
    }
    setMode("form");
  }

  function pickCategory(value: string) {
    if (value === NEW_CAT) {
      setAddingCat(true);
      return;
    }
    setCategory(value);
    setColor(colorOfCategory(value));
  }

  function confirmNewCat() {
    const name = newCat.trim();
    if (name) {
      setCategory(name);
      setColor(colorOfCategory(name));
    }
    setNewCat("");
    setAddingCat(false);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError("กรุณาใส่สิ่งที่ต้องทำ");
    const startDate = editing ? editing.start_date : dayKey;
    if (untilOn && until < startDate) return setError("วันที่สิ้นสุดต้องไม่ก่อนวันเริ่ม");
    if (editing) {
      const ok = await confirm({
        title: "บันทึกการแก้ไข?",
        message: `To do "${editing.title}" จะถูกเปลี่ยนตามที่คุณแก้ไข`,
        confirmLabel: "บันทึก",
      });
      if (!ok) return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        title: title.trim(),
        start_date: startDate,
        end_date: untilOn && until !== startDate ? until : null,
        start_time: time || null,
        category: category || null,
        color: color || null,
      };
      if (editing) await updateTodo(editing.id, payload);
      else await createTodo(payload);
      // เปลี่ยนสีให้ทั้งหมวด (ถ้าเลือกสีใหม่)
      if (category && color && color !== colorOfCategory(category)) await setCategoryColor(category, color);
      onTodosChanged();
      setMode("list");
    } catch {
      setError("บันทึกไม่สำเร็จ (ตรวจว่ารัน SQL ของสเต็ป 30, 31 และ 32 แล้ว)");
    } finally {
      setSaving(false);
    }
  }

  async function toggle(t: Todo) {
    try {
      await setTodoDone(t.id, !t.done);
      onTodosChanged();
    } catch {
      setError("อัปเดตไม่สำเร็จ");
    }
  }

  async function remove(t: Todo) {
    const ok = await confirm({
      title: "ลบ To do นี้?",
      message: `"${t.title}" จะถูกลบออกจากปฏิทิน`,
      confirmLabel: "ลบ",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await trashTodo(t.id);
      onTodosChanged();
    } catch {
      setError("ลบไม่สำเร็จ");
    }
  }

  const shell = "fixed inset-0 z-50 flex flex-col bg-gradient-to-br from-[#e6e1ff] via-[#e4eeff] to-[#e3fbf1]";
  const headBar = "flex items-center justify-between gap-3 border-b border-white/70 bg-white/50 px-5 py-4 backdrop-blur-2xl md:px-8";
  const catOptions = category && !categories.includes(category) ? [...categories, category] : categories;

  // ---------- หน้าเพิ่ม/แก้ไข To do ----------
  if (mode === "form") {
    return (
      <div role="dialog" aria-modal="true" aria-label={editing ? "แก้ไข To do" : "เพิ่ม To do"} className={shell}>
        {dialog}
        <div className={headBar}>
          <button
            type="button"
            onClick={() => setMode("list")}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3.5 py-2 text-sm text-muted transition hover:bg-white hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            กลับ
          </button>
          <h2 className="min-w-0 flex-1 truncate text-base font-semibold">
            {editing ? "แก้ไข To do" : "เพิ่ม To do"} · {dateLabel}
          </h2>
        </div>
        <div className="flex-1 overflow-y-auto">
          <form onSubmit={save} className="mx-auto w-full max-w-2xl space-y-5 px-5 py-6 md:px-8">
            <div className="space-y-5 rounded-[28px] border border-white/70 bg-white/60 p-5 shadow-glass backdrop-blur-2xl">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">สิ่งที่ต้องทำ</span>
                <input
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="เช่น ประชุมทีม / ถ่ายคลิปแผ่นปูโต๊ะ"
                  disabled={saving}
                  className={field}
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <span className="mb-1.5 block text-sm font-medium">หมวดหมู่</span>
                  {addingCat ? (
                    <div className="flex gap-2">
                      <input
                        autoFocus
                        value={newCat}
                        onChange={(e) => setNewCat(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            confirmNewCat();
                          }
                        }}
                        placeholder="ชื่อหมวดหมู่ใหม่"
                        className={field}
                      />
                      <button type="button" onClick={confirmNewCat} aria-label="ใช้หมวดนี้" className="shrink-0 rounded-2xl bg-accent px-3.5 text-white">
                        <Check className="h-4 w-4" strokeWidth={2} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingCat(false);
                          setNewCat("");
                        }}
                        aria-label="ยกเลิก"
                        className="shrink-0 rounded-2xl border border-white/70 bg-white/70 px-3.5 text-muted"
                      >
                        <X className="h-4 w-4" strokeWidth={2} />
                      </button>
                    </div>
                  ) : (
                    <Select value={category} onChange={(e) => pickCategory(e.target.value)}>
                      {catOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                      <option value={NEW_CAT}>+ สร้างหมวดหมู่ใหม่</option>
                    </Select>
                  )}
                </div>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">เวลา (ไม่ใส่ก็ได้)</span>
                  <input type="time" value={time} onChange={(e) => setTime(e.target.value)} disabled={saving} className={field} />
                </label>
              </div>

              <div>
                <span className="mb-1.5 block text-sm font-medium">สีของหมวด {category ? `"${category}"` : ""}</span>
                <div className="flex flex-wrap gap-2.5">
                  {TODO_COLORS.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setColor(c.key)}
                      aria-label={c.label}
                      title={c.label}
                      className={`flex h-9 w-9 items-center justify-center rounded-full ${c.bar} transition active:scale-90 ${
                        color === c.key ? "ring-2 ring-offset-2 ring-accent" : ""
                      }`}
                    >
                      {color === c.key && <Check className="h-4 w-4 text-white" strokeWidth={3} />}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted">เปลี่ยนสีแล้ว To do ทุกอันในหมวดนี้เปลี่ยนตาม (ไม่ใช้สีเดียวกับสถานะคลิป)</p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm text-muted">
                  <input type="checkbox" checked={untilOn} onChange={(e) => setUntilOn(e.target.checked)} className="h-4 w-4 accent-[#4a6cf0]" />
                  ทำต่อเนื่องถึงวันที่
                </label>
                {untilOn && (
                  <input
                    type="date"
                    value={until}
                    min={editing ? editing.start_date : dayKey}
                    onChange={(e) => setUntil(e.target.value)}
                    className="rounded-xl border border-white/70 bg-white/70 px-3 py-2 text-sm outline-none"
                  />
                )}
              </div>
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex justify-end gap-3">
              <Button type="button" variant="secondary" onClick={() => setMode("list")} disabled={saving}>
                ยกเลิก
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "กำลังบันทึก..." : editing ? "บันทึกการแก้ไข" : "เพิ่ม To do"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // ---------- หน้าตารางของวัน ----------
  return (
    <div role="dialog" aria-modal="true" aria-label={dateLabel} className={shell}>
      {dialog}
      <div className={headBar}>
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold tracking-tight">{dateLabel}</h2>
          <p className="mt-0.5 text-sm text-muted">
            To do {todos.length} · คลิปที่ตั้งลง {clips.length}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button onClick={() => openForm()}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            เพิ่ม To do
          </Button>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="rounded-full bg-white/70 p-2.5 text-muted transition hover:bg-white hover:text-ink"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-6 px-5 py-6 md:px-8">
          {error && <p className="text-sm text-red-600">{error}</p>}

          {specials.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {specials.map((s) => (
                <span
                  key={s.name}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                    s.kind === "holiday" ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-700"
                  }`}
                >
                  {s.kind === "holiday" ? "วันสำคัญ" : "วันขายใหญ่"} · {s.name}
                </span>
              ))}
            </div>
          )}

          <section>
            <h3 className="mb-3 text-sm font-semibold text-muted">ตารางวันนี้ (To do)</h3>
            {sortedTodos.length === 0 ? (
              <p className="rounded-3xl bg-white/50 px-4 py-6 text-center text-sm text-muted">ยังไม่มี</p>
            ) : (
              <ul className="space-y-2.5">
                {sortedTodos.map((t) => {
                  const col = todoColor(t.color, t.category);
                  return (
                    <li
                      key={t.id}
                      className="flex items-center gap-3 rounded-3xl border border-white/70 bg-white/60 py-3 pl-3 pr-3 shadow-glass backdrop-blur-2xl"
                    >
                      <button
                        type="button"
                        onClick={() => toggle(t)}
                        aria-label={t.done ? "ยังไม่เสร็จ" : "เสร็จแล้ว"}
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                          t.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-zinc-300 bg-white"
                        }`}
                      >
                        {t.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </button>
                      <TimeLabel time={t.start_time ?? ""} />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm ${t.done ? "text-muted line-through" : "font-medium"}`}>{t.title}</span>
                        {todoEnd(t) !== t.start_date && (
                          <span className="block text-xs text-muted">
                            {formatDate(t.start_date)} ถึง {formatDate(todoEnd(t))}
                          </span>
                        )}
                      </span>
                      {t.category && (
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${col.chip}`}>{t.category}</span>
                      )}
                      <button
                        type="button"
                        onClick={() => openForm(t)}
                        aria-label="แก้ไข"
                        className="shrink-0 rounded-full p-1.5 text-muted transition hover:bg-white hover:text-ink"
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(t)}
                        aria-label="ลบ"
                        className="shrink-0 rounded-full p-1.5 text-muted transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section>
            <h3 className="mb-3 text-sm font-semibold text-muted">คลิปที่ตั้งลงวันนี้</h3>
            {sortedClips.length === 0 ? (
              <p className="rounded-3xl bg-white/50 px-4 py-6 text-center text-sm text-muted">ยังไม่มี</p>
            ) : (
              <ul className="space-y-2.5">
                {sortedClips.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => onOpenClip(c.id)}
                      className="flex w-full items-center gap-3 rounded-3xl border border-white/70 bg-white/60 px-3 py-3 text-left shadow-glass backdrop-blur-2xl transition hover:bg-white/80"
                    >
                      <TimeLabel time={clipTime(c)} />
                      <CoverImage coverId={c.cover_drive_id} alt={c.title} width={120} className="h-14 w-10 shrink-0 rounded-xl" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{c.title}</span>
                        <span className="block truncate text-xs text-muted">{c.platforms.length > 0 ? c.platforms.join(", ") : "ลงคลิป"}</span>
                      </span>
                      <StatusBadge status={c.status} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
'@

# ---------- components/products/ProductForm.tsx ----------
Write-ProjectFile "components/products/ProductForm.tsx" @'
"use client";

import { useEffect, useRef, useState } from "react";
import { clearDraft, useDiscardDraftOnLeave, useDraft } from "@/lib/draft";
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
import { createEquipment, fetchEquipment, formatBaht, updateEquipment, type EquipmentItem } from "@/lib/equipment";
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
  useDiscardDraftOnLeave(dk);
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
  // ใช้เป็นอุปกรณ์ด้วย: สร้างอุปกรณ์ให้และผูกกันอัตโนมัติ
  const [asEquip, setAsEquip] = useDraft<boolean>(dk, "asEquip", false);
  const [equipCat, setEquipCat] = useDraft(dk, "equipCat", "");
  const [linkedEq, setLinkedEq] = useState<EquipmentItem | null>(null); // อุปกรณ์ที่ผูกอยู่แล้ว (ตอนแก้ไข)

  useEffect(() => {
    if (!product) return;
    let alive = true;
    fetchEquipment()
      .then((all) => {
        const eq = all.find((x) => x.product_id === product.id) ?? null;
        if (alive && eq) {
          setLinkedEq(eq);
          setAsEquip(true);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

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
    const makeEquip = asEquip && !pulled && !linkedEq; // ต้องสร้างอุปกรณ์ใหม่ให้
    if (makeEquip && !equipCat) return setError("เลือกหมวดหมู่ของอุปกรณ์ก่อน");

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
      // เป็นอุปกรณ์ด้วย: ราคานี้นับเป็นเงินลงทุนอุปกรณ์แล้ว ต้นทุนสินค้าจึงเป็น 0 (กันนับซ้ำ)
      sample_cost: makeEquip ? 0 : asEquip && linkedEq ? product?.sample_cost ?? 0 : Number(sampleCost) || 0,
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
              // ปิดสวิตช์ "ใช้เป็นอุปกรณ์ด้วย" = เลิกผูก (อุปกรณ์ยังอยู่ตามเดิม)
              product_id: asEquip ? eq.product_id : null,
            });
          } else if (makeEquip) {
            await createEquipment({
              name: payload.name,
              category: equipCat,
              price: Number(sampleCost) || 0,
              purchase_channel: null,
              purchase_date: new Date().toLocaleDateString("en-CA"),
              note: null,
              product_url: payload.product_url,
              image_url: payload.image_url,
              product_id: product.id,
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
        if (makeEquip) {
          try {
            await createEquipment({
              name: payload.name,
              category: equipCat,
              price: Number(sampleCost) || 0,
              purchase_channel: null,
              purchase_date: new Date().toLocaleDateString("en-CA"),
              note: null,
              product_url: payload.product_url,
              image_url: payload.image_url,
              product_id: id,
            });
          } catch {
            // สร้างอุปกรณ์ไม่สำเร็จ สินค้าบันทึกแล้ว เพิ่มอุปกรณ์เองทีหลังได้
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
            label={asEquip && !pulled && !linkedEq ? "ราคาที่ซื้อ (บาท)" : "ซื้อสินค้ามารีวิวราคากี่บาท"}
            hint={
              asEquip && !pulled && !linkedEq
                ? "นับเป็นเงินลงทุนอุปกรณ์ ไม่นับซ้ำเป็นต้นทุนสินค้า"
                : "ถ้าได้สินค้ามาฟรีใส่ 0 หรือเว้นว่าง ระบบนำไปหักในกำไร/ขาดทุน ส่วนค่าคอมและยอดขายมาจากไฟล์ยอดขายเอง"
            }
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

          {/* ใช้เป็นอุปกรณ์ด้วย */}
          {!pulled && (
            <div className="space-y-3">
              <button
                type="button"
                role="switch"
                aria-checked={asEquip}
                onClick={() => setAsEquip(!asEquip)}
                disabled={saving}
                className="flex w-full items-center gap-3 rounded-3xl border border-white/70 bg-white/50 px-4 py-3 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">ใช้เป็นอุปกรณ์ด้วย</span>
                  <span className="block text-xs text-muted">
                    {linkedEq
                      ? "ผูกกับอุปกรณ์แล้ว ชื่อ ลิงก์ และรูปจะเปลี่ยนตามกัน (ปิดเพื่อเลิกผูก)"
                      : "ระบบสร้างอุปกรณ์ให้และผูกกันเอง แก้ชื่อ ลิงก์ รูปที่ไหนก็เปลี่ยนตามกัน ราคาไม่ถูกนับซ้ำ"}
                  </span>
                </span>
                <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${asEquip ? "bg-accent" : "bg-zinc-300"}`}>
                  <span
                    className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${asEquip ? "left-[22px]" : "left-0.5"}`}
                  />
                </span>
              </button>
              {asEquip && !linkedEq && (
                <Field label="หมวดหมู่อุปกรณ์">
                  <OptionSelect
                    kind="equipment_category"
                    value={equipCat}
                    onChange={setEquipCat}
                    placeholder="เลือกหมวดหมู่"
                    addLabel="เพิ่มหมวดหมู่ใหม่"
                    disabled={saving}
                  />
                </Field>
              )}
            </div>
          )}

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
'@

# ---------- components/ui/ConfirmDialog.tsx ----------
Write-ProjectFile "components/ui/ConfirmDialog.tsx" @'
"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Info, TriangleAlert } from "lucide-react";

export type ConfirmOptions = {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
};

type Props = ConfirmOptions & {
  onConfirm: () => void;
  onCancel: () => void;
};

// ป๊อปอัพยืนยันก่อนแก้ไข / เปลี่ยน / ลบ
export default function ConfirmDialog({
  title,
  message,
  confirmLabel = "ยืนยัน",
  cancelLabel = "ยกเลิก",
  tone = "default",
  onConfirm,
  onCancel,
}: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // กด Esc = ยกเลิก (และไม่ให้ไปปิดหน้ารายละเอียดที่อยู่ด้านหลัง)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCancel();
      }
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onCancel]);

  const danger = tone === "danger";

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/25 p-5 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-[32px] border border-white/70 bg-white/80 p-6 text-center shadow-[inset_0_1px_0_rgb(255_255_255),0_30px_80px_-20px_rgb(40_50_120/0.45)] backdrop-blur-2xl"
      >
        <div
          className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
            danger ? "bg-red-50 text-red-600" : "bg-accent-soft text-accent"
          }`}
        >
          {danger ? (
            <TriangleAlert className="h-5 w-5" strokeWidth={1.75} />
          ) : (
            <Info className="h-5 w-5" strokeWidth={1.75} />
          )}
        </div>

        <h3 className="mt-4 text-base font-semibold">{title}</h3>
        {message && (
          <div className="mt-2 text-sm leading-relaxed text-muted">
            {message}
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-white/80 bg-white/70 px-4 py-2.5 text-sm font-medium transition hover:bg-white"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            autoFocus
            className={`rounded-full px-4 py-2.5 text-sm font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.4)] transition ${
              danger
                ? "bg-red-600 hover:bg-red-700"
                : "bg-accent hover:bg-accent-hover"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
'@

# ---------- components/ui/Modal.tsx ----------
Write-ProjectFile "components/ui/Modal.tsx" @'
"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

type Props = {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
};

// ป๊อปอัพกระจกแบบ iOS: บนมือถือเลื่อนขึ้นมาจากด้านล่าง บนคอมอยู่กลางจอ
// ไม่ปิดเมื่อกดพื้นที่ว่างด้านนอก (กันข้อมูลที่กรอกไว้หาย) ปิดด้วยปุ่ม X หรือกด Esc
export default function Modal({
  title,
  description,
  onClose,
  children,
  wide,
}: Props) {
  // วาดป๊อปอัปไว้ที่ชั้นนอกสุดของหน้า (body) กันถูกขังอยู่ในการ์ดกระจกจนกดปิดไม่ได้
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/25 backdrop-blur-sm md:items-center md:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[32px] border border-white/70 bg-white/80 shadow-[inset_0_1px_0_rgb(255_255_255),0_30px_80px_-20px_rgb(40_50_120/0.45)] backdrop-blur-2xl md:rounded-[32px] ${
          wide ? "md:max-w-4xl" : "md:max-w-2xl"
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 md:px-7">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
            {description && (
              <p className="mt-0.5 text-sm text-muted">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="shrink-0 rounded-full p-2 text-muted transition hover:bg-white hover:text-ink"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-5 md:px-7 md:py-6">{children}</div>
      </div>
    </div>,
    document.body
  );
}
'@

# ---------- lib/draft.ts ----------
Write-ProjectFile "lib/draft.ts" @'
"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

// เก็บข้อมูลที่กรอกค้างไว้ในเครื่อง (localStorage) เพื่อไม่ให้หายเมื่อสลับไปแอปอื่นแล้วหน้าเว็บถูกโหลดใหม่
const PREFIX = "draft:";
const MAX_AGE = 3 * 24 * 60 * 60 * 1000; // เก็บไว้ 3 วัน

type Stored = { t: number; v: Record<string, unknown> };

function read(key: string): Stored | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored;
    if (Date.now() - parsed.t > MAX_AGE) {
      localStorage.removeItem(PREFIX + key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasDraft(key: string): boolean {
  const d = read(key);
  return Boolean(d && Object.keys(d.v).length > 0);
}

export function clearDraft(key: string | null): void {
  if (!key) return;
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // ไม่มี localStorage ก็ไม่เป็นไร
  }
}

function write(key: string, field: string, value: unknown): void {
  try {
    const cur = read(key);
    const next: Stored = { t: Date.now(), v: { ...(cur?.v ?? {}), [field]: value } };
    localStorage.setItem(PREFIX + key, JSON.stringify(next));
  } catch {
    // เต็มหรือถูกปิด ก็ข้ามไป
  }
}

// ใช้แทน useState: ถ้า key เป็น null (เช่น โหมดแก้ไขของเดิม) จะทำงานเหมือน useState ปกติ
export function useDraft<T>(
  key: string | null,
  field: string,
  initial: T
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(initial);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    if (key) {
      const d = read(key);
      if (d && field in d.v) setValue(d.v[field] as T);
    }
    setRestored(true);
  }, [key, field]);

  useEffect(() => {
    if (!key || !restored) return;
    write(key, field, value);
  }, [key, field, value, restored]);

  return [value, setValue];
}

// ล้างฉบับร่างเมื่อออกจากหน้าฟอร์มด้วยตัวเอง (กดกลับ/ยกเลิก/บันทึก) กดเพิ่มใหม่ครั้งหน้าจึงเริ่มจากฟอร์มว่าง
// ถ้าหน้าเว็บถูกโหลดใหม่เองตอนสลับแอป ฟอร์มไม่ได้ถูกปิด ฉบับร่างจึงยังอยู่
export function useDiscardDraftOnLeave(key: string | null): void {
  useEffect(() => {
    if (!key) return;
    return () => clearDraft(key);
  }, [key]);
}
'@

Write-Host ""
Write-Host "DONE. Step 33 files are in place. No SQL needed this time." -ForegroundColor Green
