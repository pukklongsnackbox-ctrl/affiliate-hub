"use client";

import { useMemo, useRef, useState } from "react";
import { CheckCircle2, FileSpreadsheet, Upload } from "lucide-react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import { PLATFORMS } from "@/config/settings";
import type { Clip } from "@/lib/clips";
import {
  guessMapping,
  parseCsv,
  parseDate,
  parseNumber,
  type ColumnKey,
} from "@/lib/csv";
import { formatBaht } from "@/lib/equipment";
import type { Product } from "@/lib/products";
import { importSales, type ImportRow } from "@/lib/sales";

type Props = {
  clips: Clip[];
  products: Product[];
  onDone: (message: string) => void;
  onCancel: () => void;
};

const FIELDS: { key: ColumnKey; label: string; required?: boolean; hint?: string }[] = [
  { key: "date", label: "วันที่ขาย", required: true },
  { key: "commission", label: "ค่าคอมมิชชั่น", required: true },
  { key: "sales", label: "ยอดขาย" },
  { key: "orders", label: "จำนวนออเดอร์", hint: "ถ้าไม่เลือก นับแถวละ 1 ออเดอร์" },
  {
    key: "sub",
    label: "รหัสคลิป (Sub ID)",
    hint: "ถ้ามีรหัสคลิป เช่น 1612-2026_01 ระบบจะผูกยอดขายกับคลิปให้อัตโนมัติ",
  },
  { key: "product", label: "ชื่อสินค้า", hint: "ใช้จับคู่กับสินค้าที่บันทึกไว้" },
];

const norm = (v: string) => v.trim().toLowerCase();

// ตัวเลือกแหล่งที่มาของไฟล์: TikTok / Shopee ก่อน ตามด้วยแพลตฟอร์มอื่นในตั้งค่า
function sourceOptions(): string[] {
  const list = [...PLATFORMS] as string[];
  const first = list.filter((p) => /shopee|tiktok/i.test(p));
  const rest = list.filter((p) => !/shopee|tiktok/i.test(p));
  return [...first, ...rest];
}

export default function ImportSales({ clips, products, onDone, onCancel }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const sources = useMemo(sourceOptions, []);
  const [platform, setPlatform] = useState<string>("");
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<ColumnKey, number> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleFile(file: File) {
    setError("");
    try {
      const table = parseCsv(await file.text());
      if (table.length < 2) {
        setError("ไฟล์ว่างหรืออ่านไม่ได้ ลองบันทึกเป็น CSV (UTF-8) แล้วเลือกใหม่");
        return;
      }
      const head = table[0].map((h) => h.trim());
      const body = table.slice(1);
      setFileName(file.name);
      setHeaders(head);
      setRows(body);
      setMapping(guessMapping(head, body, platform));
    } catch {
      setError("อ่านไฟล์ไม่สำเร็จ");
    }
  }

  const prepared = useMemo(() => {
    if (!mapping) return { items: [] as ImportRow[], bad: 0, clipHits: 0, productHits: 0 };
    const cell = (r: string[], key: ColumnKey) =>
      mapping[key] >= 0 ? (r[mapping[key]] ?? "").trim() : "";
    const seen = new Map<string, number>();
    const items: ImportRow[] = [];
    let bad = 0;
    let clipHits = 0;
    let productHits = 0;

    for (const r of rows) {
      const date = parseDate(cell(r, "date"));
      if (!date) {
        bad++;
        continue;
      }
      const sub = cell(r, "sub");
      const productName = cell(r, "product");
      const orders =
        mapping.orders >= 0 ? Math.max(0, Math.floor(parseNumber(cell(r, "orders")))) : 1;
      const sales = parseNumber(cell(r, "sales"));
      const commission = parseNumber(cell(r, "commission"));

      let clip: Clip | undefined;
      if (sub) {
        const s = norm(sub);
        clip =
          clips.find((c) => norm(c.title) === s) ??
          clips.find((c) => s.includes(norm(c.title)));
      }
      let product: Product | undefined;
      if (productName) {
        const p = norm(productName);
        product =
          products.find((x) => norm(x.name) === p) ??
          products.find(
            (x) => norm(x.name).length >= 3 && (p.includes(norm(x.name)) || norm(x.name).includes(p))
          );
      }
      if (!product && clip?.product_id) {
        product = products.find((x) => x.id === clip!.product_id);
      }
      if (clip) clipHits++;
      if (product) productHits++;

      const fingerprint = [date, sub, productName, orders, sales, commission].join("|");
      const n = (seen.get(fingerprint) ?? 0) + 1;
      seen.set(fingerprint, n);

      items.push({
        clip_id: clip?.id ?? null,
        product_id: product?.id ?? null,
        platform,
        order_date: date,
        orders,
        sales_amount: sales,
        commission_amount: commission,
        external_key: `${fingerprint}#${n}`,
      });
    }
    return { items, bad, clipHits, productHits };
  }, [mapping, rows, clips, products, platform]);

  const totalCommission = prepared.items.reduce((s, i) => s + i.commission_amount, 0);
  const canImport =
    mapping !== null && mapping.date >= 0 && mapping.commission >= 0 && prepared.items.length > 0;

  async function handleImport() {
    setBusy(true);
    setError("");
    try {
      const { inserted, skipped } = await importSales(prepared.items);
      onDone(
        `นำเข้าสำเร็จ ${inserted} แถว` +
          (skipped > 0 ? ` (ข้าม ${skipped} แถวที่เคยนำเข้าแล้ว)` : "")
      );
    } catch (err) {
      const message = (err as { message?: string })?.message;
      setError(message ? `นำเข้าไม่สำเร็จ: ${message}` : "นำเข้าไม่สำเร็จ");
      setBusy(false);
    }
  }

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept=".csv,.txt,text/csv"
      className="hidden"
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) handleFile(f);
      }}
    />
  );

  // ขั้นที่ 1: เลือกว่าไฟล์มาจากไหน
  if (!platform) {
    return (
      <Modal
        title="นำเข้ายอดขายจากไฟล์"
        description="ขั้นที่ 1 · ไฟล์นี้มาจากแพลตฟอร์มไหน"
        onClose={onCancel}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {sources.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPlatform(p)}
              className="flex items-center gap-3 rounded-3xl border border-white/70 bg-white/55 px-5 py-4 text-left text-sm font-semibold shadow-[inset_0_1px_0_rgb(255_255_255/0.9)] transition hover:bg-white/85"
            >
              <FileSpreadsheet className="h-5 w-5 text-accent" strokeWidth={1.75} />
              {p}
            </button>
          ))}
        </div>
        <p className="mt-4 text-xs text-muted">
          เลือกแล้วระบบจะอ่านไฟล์และเดาว่าคอลัมน์ไหนคืออะไรให้อัตโนมัติ
        </p>
      </Modal>
    );
  }

  // ขั้นที่ 2: เลือกไฟล์
  if (!mapping) {
    return (
      <Modal
        title={`นำเข้ายอดขายจาก ${platform}`}
        description="ขั้นที่ 2 · เลือกไฟล์ CSV ที่ดาวน์โหลดจากแพลตฟอร์ม"
        onClose={onCancel}
      >
        {input}
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center gap-2 rounded-3xl border border-dashed border-accent/40 bg-white/40 px-6 py-12 text-sm text-muted transition hover:bg-white/70"
          >
            <Upload className="h-6 w-6 text-accent" strokeWidth={1.75} />
            กดเพื่อเลือกไฟล์ CSV
          </button>
          <p className="text-xs text-muted">
            ถ้าเป็นไฟล์ Excel (.xlsx) ให้เปิดแล้วบันทึกเป็น CSV UTF-8 ก่อน
          </p>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-between">
            <Button variant="secondary" onClick={() => setPlatform("")}>
              เปลี่ยนแพลตฟอร์ม
            </Button>
            <Button variant="secondary" onClick={onCancel}>
              ปิด
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  const sampleOf = (i: number) =>
    i < 0
      ? ""
      : rows
          .slice(0, 3)
          .map((r) => (r[i] ?? "").trim())
          .filter(Boolean)
          .join(" · ");

  // ขั้นที่ 3: ผลวิเคราะห์ไฟล์ + ตรวจสอบ
  return (
    <Modal
      title={`ผลอ่านไฟล์จาก ${platform}`}
      description="ขั้นที่ 3 · ตรวจว่าระบบเดาคอลัมน์ถูกไหม แก้ได้ถ้าไม่ตรง"
      onClose={onCancel}
      wide
    >
      {input}
      <div className="space-y-5">
        <div className="flex items-center gap-2 text-sm">
          <FileSpreadsheet className="h-4 w-4 text-accent" strokeWidth={1.75} />
          <span className="truncate font-medium">{fileName}</span>
          <span className="text-muted">· {rows.length} แถว · {headers.length} คอลัมน์</span>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="ml-auto text-xs text-accent hover:underline"
          >
            เปลี่ยนไฟล์
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {FIELDS.map((f) => (
            <label key={f.key} className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-sm font-medium">
                {f.label}
                {f.required && <span className="text-red-500">*</span>}
                {mapping[f.key] >= 0 && (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" strokeWidth={2} />
                )}
              </span>
              <Select
                value={mapping[f.key]}
                onChange={(e) => setMapping({ ...mapping, [f.key]: Number(e.target.value) })}
              >
                <option value={-1}>— ไม่ใช้ —</option>
                {headers.map((h, i) => (
                  <option key={i} value={i}>
                    {h || `คอลัมน์ ${i + 1}`}
                  </option>
                ))}
              </Select>
              {mapping[f.key] >= 0 ? (
                <span className="mt-1 block truncate text-xs text-muted">
                  ตัวอย่าง: {sampleOf(mapping[f.key]) || "(ว่าง)"}
                </span>
              ) : (
                f.hint && <span className="mt-1 block text-xs text-muted">{f.hint}</span>
              )}
            </label>
          ))}
        </div>

        <div className="rounded-3xl border border-white/70 bg-white/50 p-4 text-sm">
          <p className="font-medium">สรุปก่อนนำเข้า</p>
          <ul className="mt-2 space-y-1 text-muted">
            <li>
              พร้อมนำเข้า {prepared.items.length} แถว (ค่าคอมรวม {formatBaht(totalCommission)}) จาก {platform}
            </li>
            <li>
              จับคู่คลิปได้ {prepared.clipHits} แถว · จับคู่สินค้าได้ {prepared.productHits} แถว
            </li>
            {prepared.bad > 0 && (
              <li className="text-amber-700">ข้าม {prepared.bad} แถวที่อ่านวันที่ไม่ได้</li>
            )}
          </ul>
          {prepared.items.length > 0 && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-muted">
                  <tr>
                    <th className="py-1 pr-3 font-medium">วันที่</th>
                    <th className="py-1 pr-3 font-medium">ออเดอร์</th>
                    <th className="py-1 pr-3 font-medium">ยอดขาย</th>
                    <th className="py-1 pr-3 font-medium">ค่าคอม</th>
                    <th className="py-1 font-medium">คลิป</th>
                  </tr>
                </thead>
                <tbody>
                  {prepared.items.slice(0, 5).map((i) => (
                    <tr key={i.external_key} className="border-t border-line">
                      <td className="py-1.5 pr-3">{i.order_date}</td>
                      <td className="py-1.5 pr-3">{i.orders}</td>
                      <td className="py-1.5 pr-3">{formatBaht(i.sales_amount)}</td>
                      <td className="py-1.5 pr-3">{formatBaht(i.commission_amount)}</td>
                      <td className="py-1.5">{clips.find((c) => c.id === i.clip_id)?.title ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {!canImport && (
          <p className="text-xs text-muted">
            ต้องเลือกคอลัมน์วันที่และค่าคอมมิชชั่นก่อน จึงจะนำเข้าได้
          </p>
        )}

        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            ยกเลิก
          </Button>
          <Button onClick={handleImport} disabled={!canImport || busy}>
            {busy ? "กำลังนำเข้า..." : `นำเข้า ${prepared.items.length} แถว`}
          </Button>
        </div>
      </div>
    </Modal>
  );
}