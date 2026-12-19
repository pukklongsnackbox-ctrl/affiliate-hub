"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLink, Film, HardDrive, Pencil, Plus, Trash2 } from "lucide-react";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Field from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { useConfirm } from "@/components/ui/useConfirm";
import FootageUploadModal from "@/components/footage/FootageUploadModal";
import ProductThumb from "@/components/products/ProductThumb";
import { FOOTAGE_STATUSES, FOOTAGE_TAGS } from "@/config/footage";
import {
  fetchFootages,
  formatSize,
  trashFootage,
  updateFootage,
  type Footage,
} from "@/lib/footage";
import { fetchDriveStorage, type DriveStorage } from "@/lib/footageUpload";
import { formatDate } from "@/lib/format";
import type { Product } from "@/lib/products";

type Props = {
  products: Product[];
  uploadFor: string | null | undefined; // undefined = ปิด, null = เปิดโดยไม่เลือกสินค้า, string = เลือกสินค้านั้น
  onUploadClose: () => void;
  onUploadOpen: () => void;
  reloadProducts: () => Promise<void>;
};

const GB = 1024 ** 3;

export default function FootageTab({
  products,
  uploadFor,
  onUploadClose,
  onUploadOpen,
  reloadProducts,
}: Props) {
  const { confirm, dialog } = useConfirm();
  const [items, setItems] = useState<Footage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [storage, setStorage] = useState<DriveStorage | null>(null);
  const [productFilter, setProductFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [editing, setEditing] = useState<Footage | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await fetchFootages());
      setError("");
    } catch {
      setError("โหลดฟุตเทจไม่สำเร็จ (ตรวจว่ารัน SQL สร้างตาราง footages แล้ว)");
    } finally {
      setLoading(false);
    }
    fetchDriveStorage().then(setStorage).catch(() => setStorage(null));
  }, []);

  useEffect(() => {
    load();
    // เมื่อมีไฟล์อัปโหลดเบื้องหลังเสร็จ ให้รีเฟรชรายการอัตโนมัติ
    const onChanged = () => load();
    window.addEventListener("uploads-changed", onChanged);
    return () => window.removeEventListener("uploads-changed", onChanged);
  }, [load]);

  const productOf = (id: string | null) => products.find((p) => p.id === id);

  const filtered = useMemo(
    () =>
      items.filter(
        (f) =>
          (!productFilter || f.product_id === productFilter) &&
          (!statusFilter || f.status === statusFilter)
      ),
    [items, productFilter, statusFilter]
  );

  // จัดกลุ่ม สินค้า -> วันที่
  const groups = useMemo(() => {
    const byProduct = new Map<string, Map<string, Footage[]>>();
    for (const f of filtered) {
      const key = f.product_id ?? "";
      const dates = byProduct.get(key) ?? new Map<string, Footage[]>();
      const list = dates.get(f.shoot_date) ?? [];
      list.push(f);
      dates.set(f.shoot_date, list);
      byProduct.set(key, dates);
    }
    return Array.from(byProduct.entries());
  }, [filtered]);

  const pending = items.filter((f) => f.status === FOOTAGE_STATUSES[0]).length;
  const totalSize = items.reduce((s, f) => s + f.size, 0);

  async function handleTrash(f: Footage) {
    const ok = await confirm({
      title: "ย้ายฟุตเทจนี้ไปถังขยะ?",
      message: `${f.file_name} จะถูกซ่อนจากรายการ (ไฟล์ใน Google Drive ยังอยู่ และกู้คืนได้จากหน้าตั้งค่า)`,
      confirmLabel: "ย้ายไปถังขยะ",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await trashFootage(f.id);
      load();
    } catch {
      setError("ย้ายไปถังขยะไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
  }

  async function toggleStatus(f: Footage) {
    const next = f.status === FOOTAGE_STATUSES[0] ? FOOTAGE_STATUSES[1] : FOOTAGE_STATUSES[0];
    try {
      await updateFootage(f.id, { status: next });
      load();
    } catch {
      setError("เปลี่ยนสถานะไม่สำเร็จ");
    }
  }

  if (loading) return <p className="text-sm text-muted">กำลังโหลด...</p>;

  const pct = storage?.ok && storage.limit > 0 ? Math.min(100, (storage.usage / storage.limit) * 100) : 0;
  const nearFull = storage?.ok && storage.limit > 0 && pct >= 85;

  return (
    <div className="space-y-5">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      <div className="rounded-[28px] border border-white/70 bg-white/50 p-5 shadow-glass backdrop-blur-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              <HardDrive className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <div>
              <p className="text-sm font-semibold">พื้นที่ Google Drive</p>
              <p className="text-xs text-muted">
                {storage?.ok
                  ? storage.limit > 0
                    ? `ใช้ไป ${(storage.usage / GB).toFixed(1)} จาก ${(storage.limit / GB).toFixed(0)} GB`
                    : `ใช้ไป ${(storage.usage / GB).toFixed(1)} GB`
                  : "ยังอ่านพื้นที่ไม่ได้"}
                {" · "}ฟุตเทจในระบบ {items.length} ไฟล์ ({formatSize(totalSize)}) · รอตัดต่อ {pending}
              </p>
            </div>
          </div>
          <Button onClick={onUploadOpen}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            อัปโหลดฟุตเทจ
          </Button>
        </div>
        {storage?.ok && storage.limit > 0 && (
          <div className="mt-4">
            <div className="h-2.5 overflow-hidden rounded-full bg-white/80">
              <div
                className={`h-full rounded-full ${nearFull ? "bg-red-500" : "bg-accent"}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            {nearFull && (
              <p className="mt-2 text-xs text-red-600">
                พื้นที่ใกล้เต็มแล้ว ควรลบไฟล์ที่ไม่ใช้ หรือเพิ่มพื้นที่ Google One ก่อนอัปโหลดต่อ
              </p>
            )}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Film}
          title="ยังไม่มีฟุตเทจ"
          description="กด อัปโหลดฟุตเทจ เพื่อส่งไฟล์ที่ถ่ายไว้ขึ้น Google Drive แยกตามสินค้าและวันที่"
        />
      ) : (
        <>
          <div className="flex flex-wrap gap-3">
            <div className="w-full sm:w-64">
              <Select value={productFilter} onChange={(e) => setProductFilter(e.target.value)} aria-label="กรองตามสินค้า">
                <option value="">ทุกสินค้า</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-full sm:w-48">
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="กรองตามสถานะ">
                <option value="">ทุกสถานะ</option>
                {FOOTAGE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {groups.length === 0 && <p className="text-sm text-muted">ไม่มีฟุตเทจในตัวกรองนี้</p>}

          {groups.map(([pid, dates]) => {
            const p = productOf(pid || null);
            return (
              <section
                key={pid || "none"}
                className="rounded-[28px] border border-white/70 bg-white/45 p-4 shadow-glass backdrop-blur-2xl"
              >
                <div className="mb-3 flex items-center gap-3">
                  <ProductThumb src={p?.image_url} alt={p?.name ?? "สินค้า"} className="h-12 w-12 rounded-2xl" />
                  <h3 className="min-w-0 flex-1 truncate text-base font-semibold">{p?.name ?? "ไม่ระบุสินค้า"}</h3>
                </div>
                <div className="space-y-4">
                  {Array.from(dates.entries()).map(([date, list]) => (
                    <div key={date}>
                      <p className="mb-2 text-xs font-medium text-muted">
                        {formatDate(date)} · {list.length} ไฟล์
                      </p>
                      <ul className="divide-y divide-white/60 overflow-hidden rounded-2xl bg-white/50">
                        {list.map((f) => (
                          <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium">{f.file_name}</p>
                              <p className="mt-0.5 text-xs text-muted">
                                {formatSize(f.size)}
                                {f.note ? ` · ${f.note}` : ""}
                              </p>
                              {f.tags.length > 0 && (
                                <div className="mt-1.5 flex flex-wrap gap-1.5">
                                  {f.tags.map((t) => (
                                    <span key={t} className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-medium text-accent">
                                      {t}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleStatus(f)}
                              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                                f.status === FOOTAGE_STATUSES[1]
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-amber-50 text-amber-700"
                              }`}
                              title="กดเพื่อสลับสถานะ"
                            >
                              {f.status}
                            </button>
                            <span className="flex items-center gap-0.5">
                              {f.drive_url && (
                                <a
                                  href={f.drive_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  aria-label="เปิดใน Drive"
                                  className="rounded-full p-2 text-muted transition hover:bg-white hover:text-ink"
                                >
                                  <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
                                </a>
                              )}
                              <button
                                type="button"
                                aria-label="แก้ไข"
                                onClick={() => setEditing(f)}
                                className="rounded-full p-2 text-muted transition hover:bg-white hover:text-ink"
                              >
                                <Pencil className="h-4 w-4" strokeWidth={1.75} />
                              </button>
                              <button
                                type="button"
                                aria-label="ลบ"
                                onClick={() => handleTrash(f)}
                                className="rounded-full p-2 text-muted transition hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                              </button>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </>
      )}

      {uploadFor !== undefined && (
        <FootageUploadModal
          products={products}
          presetProductId={uploadFor ?? undefined}
          reloadProducts={reloadProducts}
          onCancel={onUploadClose}
          onQueued={(message) => {
            onUploadClose();
            setNotice(message);
          }}
        />
      )}

      {editing && (
        <EditFootage
          footage={editing}
          onCancel={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            load();
          }}
        />
      )}
      {dialog}
    </div>
  );
}

function EditFootage({
  footage,
  onCancel,
  onDone,
}: {
  footage: Footage;
  onCancel: () => void;
  onDone: () => void;
}) {
  const [tags, setTags] = useState<string[]>(footage.tags);
  const [status, setStatus] = useState(footage.status);
  const [note, setNote] = useState(footage.note ?? "");
  const [link, setLink] = useState(footage.link_url ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setBusy(true);
    try {
      await updateFootage(footage.id, {
        tags,
        status,
        note: note.trim() || null,
        link_url: link.trim() || null,
      });
      onDone();
    } catch {
      setError("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
      setBusy(false);
    }
  }

  return (
    <Modal title="แก้ไขข้อมูลฟุตเทจ" description={footage.file_name} onClose={onCancel}>
      <div className="space-y-4">
        <div>
          <span className="mb-1.5 block text-sm font-medium">แท็กช็อต</span>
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
        <Field label="สถานะ">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            {FOOTAGE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="ลิงก์ข้อมูล">
          <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." />
        </Field>
        <Field label="โน้ต">
          <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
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