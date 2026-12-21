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
  const [link, setLink] = useState("");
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
      linkUrl: link.trim() || product.product_url || null,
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
          <Field
            label="ลิงก์ข้อมูลอื่นๆ"
            hint={product?.product_url ? "เว้นว่างไว้ = ใช้ลิงก์สินค้าที่บันทึกไว้" : "เช่น ลิงก์รีวิว ลิงก์อ้างอิง"}
          >
            <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." />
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