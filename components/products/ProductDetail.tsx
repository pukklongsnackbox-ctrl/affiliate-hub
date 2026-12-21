"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, ChevronRight, Clapperboard, ExternalLink, Film, Pencil, Plus, Trash2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { useConfirm } from "@/components/ui/useConfirm";
import EditFootage from "@/components/footage/EditFootage";
import CoverImage from "@/components/posts/CoverImage";
import StatusBadge from "@/components/posts/StatusBadge";
import ProductThumb from "@/components/products/ProductThumb";
import type { Clip } from "@/lib/clips";
import { FOOTAGE_STATUSES } from "@/config/footage";
import { formatBaht } from "@/lib/equipment";
import { formatSize, trashFootage, updateFootage, type Footage } from "@/lib/footage";
import { formatDate, formatDateTime } from "@/lib/format";
import type { ProductStat } from "@/lib/profit";
import type { Product } from "@/lib/products";

type Props = {
  product: Product;
  stat: ProductStat;
  footages: Footage[]; // ฟุตเทจของสินค้านี้
  clips: Clip[]; // คลิป/งานที่ผูกกับสินค้านี้
  onOpenClip: (id: string) => void;
  onClose: () => void;
  onEdit: () => void;
  onTrash: () => void;
  onFootageChanged: () => void;
};

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/70 bg-white/55 px-3 py-2.5">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="mt-0.5 text-sm font-semibold">{value}</div>
    </div>
  );
}

// หน้ารายละเอียดสินค้า: เปิดเมื่อกดที่สินค้า มีตัวเลข ฟุตเทจ และปุ่มจัดการ
export default function ProductDetail({
  product,
  stat,
  footages,
  clips,
  onOpenClip,
  onClose,
  onEdit,
  onTrash,
  onFootageChanged,
}: Props) {
  const { confirm, dialog } = useConfirm();
  const [editing, setEditing] = useState<Footage | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"clips" | "footage">("clips");

  const byDate = useMemo(() => {
    const map = new Map<string, Footage[]>();
    for (const f of footages) map.set(f.shoot_date, [...(map.get(f.shoot_date) ?? []), f]);
    return Array.from(map.entries());
  }, [footages]);

  async function toggleStatus(f: Footage) {
    const next = f.status === FOOTAGE_STATUSES[0] ? FOOTAGE_STATUSES[1] : FOOTAGE_STATUSES[0];
    try {
      await updateFootage(f.id, { status: next });
      onFootageChanged();
    } catch {
      setError("เปลี่ยนสถานะไม่สำเร็จ");
    }
  }

  async function remove(f: Footage) {
    const ok = await confirm({
      title: "ย้ายฟุตเทจนี้ไปถังขยะ?",
      message: `${f.file_name} จะถูกซ่อนจากรายการ (ไฟล์ใน Google Drive ยังอยู่ และกู้คืนได้จากหน้าตั้งค่า)`,
      confirmLabel: "ย้ายไปถังขยะ",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await trashFootage(f.id);
      onFootageChanged();
    } catch {
      setError("ย้ายไปถังขยะไม่สำเร็จ");
    }
  }

  const profit = stat.profit;
  const good = profit >= 0;
  const pill =
    "inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/60 px-3.5 py-2 text-sm text-muted transition hover:text-ink";

  return (
    <>
      <Modal title={product.name} onClose={onClose} wide>
        <div className="space-y-5">
          {/* ส่วนหัว: รูป + ข้อมูลหลัก + กำไร */}
          <div className="flex items-center gap-4 rounded-3xl border border-white/70 bg-white/50 p-4">
            <ProductThumb src={product.image_url} alt={product.name} className="h-24 w-24 shrink-0 rounded-2xl" />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted">
                {[product.brand, product.platform].filter(Boolean).join(" · ") || "ยังไม่ระบุแบรนด์/แพลตฟอร์ม"}
              </p>
              <p className="mt-1 text-sm text-muted">ซื้อมารีวิว {formatBaht(product.sample_cost)}</p>
              <p className={`mt-1 text-2xl font-semibold tracking-tight ${good ? "text-emerald-600" : "text-red-600"}`}>
                {good ? "+" : "-"}
                {formatBaht(Math.abs(profit))}
              </p>
              <p className="text-[11px] text-muted">{good ? "กำไรสุทธิ" : "ยังขาดทุน (รวมต้นทุนและค่าแอด)"}</p>
            </div>
          </div>

          {/* ตัวเลขสำคัญ */}
          <div className="grid grid-cols-3 gap-2">
            <Metric label="ออเดอร์" value={`${stat.orders}`} />
            <Metric label="ยอดขาย" value={formatBaht(stat.salesAmount)} />
            <Metric label="ค่าคอม" value={formatBaht(stat.commission)} />
          </div>

          {/* ปุ่มหลัก 2 ปุ่ม */}
          <div className="grid grid-cols-2 gap-3">
            <Link
              href={`/posts/new?product=${product.id}`}
              className="flex items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 text-sm font-semibold text-white shadow-[0_8px_24px_-8px_rgb(74_108_240/0.7)] transition hover:opacity-90 active:scale-[0.98]"
            >
              <Clapperboard className="h-4 w-4" strokeWidth={2} />
              ลงคลิป
            </Link>
            <Link
              href={`/products/footage/new?product=${product.id}`}
              className="flex items-center justify-center gap-2 rounded-2xl border border-white/80 bg-white/70 px-4 py-3.5 text-sm font-semibold text-accent transition hover:bg-white active:scale-[0.98]"
            >
              <Film className="h-4 w-4" strokeWidth={2} />
              เพิ่มฟุตเทจ
            </Link>
          </div>

          {/* แท็บ คลิป / ฟุตเทจ */}
          <div className="flex rounded-full bg-white/50 p-1">
            {(
              [
                ["clips", "คลิปที่ลงงาน", clips.length],
                ["footage", "ฟุตเทจ", footages.length],
              ] as const
            ).map(([k, label, n]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`flex-1 rounded-full px-4 py-2 text-sm font-medium transition ${
                  tab === k ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
                }`}
              >
                {label} ({n})
              </button>
            ))}
          </div>

          {tab === "clips" && (
            <section>
              {clips.length === 0 ? (
                <div className="rounded-3xl bg-white/45 px-4 py-10 text-center">
                  <Clapperboard className="mx-auto h-8 w-8 text-muted" strokeWidth={1.5} />
                  <p className="mt-3 text-sm text-muted">ยังไม่มีคลิปของสินค้านี้</p>
                  <p className="text-xs text-muted">กด ลงคลิป ด้านบน ระบบเลือกสินค้านี้ให้แล้ว</p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {clips.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => onOpenClip(c.id)}
                        className="flex w-full items-center gap-4 rounded-3xl border border-white/70 bg-white/55 p-3 text-left transition hover:bg-white/80 active:scale-[0.99]"
                      >
                        <CoverImage
                          coverId={c.cover_drive_id}
                          alt={c.title}
                          width={240}
                          className="h-[104px] w-[78px] shrink-0 rounded-2xl"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{c.title}</span>
                          {c.description && (
                            <span className="mt-0.5 line-clamp-2 text-xs text-muted">{c.description}</span>
                          )}
                          <span className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
                            <CalendarClock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                            <span className="truncate">
                              {c.publish_at ? formatDateTime(c.publish_at) : "ยังไม่กำหนดวันลง"}
                              {c.platforms.length > 0 ? ` · ${c.platforms.join(", ")}` : ""}
                            </span>
                          </span>
                          <span className="mt-2 inline-block">
                            <StatusBadge status={c.status} />
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {tab === "footage" && (
            <section>
            {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
            {footages.length === 0 ? (
              <p className="rounded-2xl bg-white/45 px-4 py-6 text-center text-sm text-muted">
                ยังไม่มีฟุตเทจของสินค้านี้ กด เพิ่มฟุตเทจ เพื่ออัปโหลดขึ้น Google Drive
              </p>
            ) : (
              <div className="space-y-4">
                {byDate.map(([date, list]) => (
                  <div key={date}>
                    <p className="mb-2 text-xs font-medium text-muted">
                      {formatDate(date)} · {list.length} ไฟล์
                    </p>
                    <ul className="divide-y divide-white/60 overflow-hidden rounded-2xl bg-white/55">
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
                            title="กดเพื่อสลับสถานะ"
                            className={`rounded-full px-3 py-1 text-xs font-medium ${
                              f.status === FOOTAGE_STATUSES[1] ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                            }`}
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
                              onClick={() => remove(f)}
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
            )}
            </section>
          )}

          {/* จัดการสินค้า */}
          <div className="flex flex-wrap gap-2 border-t border-white/60 pt-4">
            {product.product_url && (
              <a href={product.product_url} target="_blank" rel="noreferrer" className={pill}>
                <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
                ลิงก์สินค้า
              </a>
            )}
            <button type="button" onClick={onEdit} className={pill}>
              <Pencil className="h-4 w-4" strokeWidth={1.75} />
              แก้ไข
            </button>
            <button type="button" onClick={onTrash} className={pill + " hover:bg-red-50 hover:text-red-600"}>
              <Trash2 className="h-4 w-4" strokeWidth={1.75} />
              ลบสินค้า
            </button>
          </div>
        </div>
      </Modal>
      {editing && (
        <EditFootage
          footage={editing}
          onCancel={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            onFootageChanged();
          }}
        />
      )}
      {dialog}
    </>
  );
}