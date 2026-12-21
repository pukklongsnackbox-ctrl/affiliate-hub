"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Camera, ChevronRight, Clapperboard, ExternalLink, Film, Pencil, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/ui/useConfirm";
import EditFootage from "@/components/footage/EditFootage";
import ClipDetail from "@/components/posts/ClipDetail";
import CoverImage from "@/components/posts/CoverImage";
import StatusBadge from "@/components/posts/StatusBadge";
import ProductForm from "@/components/products/ProductForm";
import ProductThumb from "@/components/products/ProductThumb";
import { fetchAds, type Ad } from "@/lib/ads";
import { fetchClips, type Clip } from "@/lib/clips";
import { fetchEquipment, formatBaht, type EquipmentItem } from "@/lib/equipment";
import { FOOTAGE_STATUSES } from "@/config/footage";
import { fetchFootages, formatSize, trashFootage, updateFootage, type Footage } from "@/lib/footage";
import { formatDate, formatDateTime } from "@/lib/format";
import { productStat } from "@/lib/profit";
import { fetchProducts, trashProduct, type Product } from "@/lib/products";
import { fetchSales, type Sale } from "@/lib/sales";

// หน้าสินค้าแบบเต็มหน้า: ข้อมูลสินค้า + คลิปที่ลงงาน + ฟุตเทจ
export default function ProductView() {
  const router = useRouter();
  const { confirm, dialog } = useConfirm();
  const [id, setId] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [ads, setAds] = useState<Ad[]>([]);
  const [footages, setFootages] = useState<Footage[]>([]);
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [clipId, setClipId] = useState<string | null>(null);
  const [editingFootage, setEditingFootage] = useState<Footage | null>(null);
  const [editingProduct, setEditingProduct] = useState(false);

  useEffect(() => {
    try {
      setId(new URLSearchParams(window.location.search).get("id"));
      const saved = sessionStorage.getItem("clip-notice");
      if (saved) {
        setNotice(saved);
        sessionStorage.removeItem("clip-notice");
      }
    } catch {
      // ไม่เป็นไร
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const [p, c, s, a, f, e] = await Promise.all([
        fetchProducts(),
        fetchClips(),
        fetchSales(),
        fetchAds(),
        fetchFootages().catch(() => [] as Footage[]),
        fetchEquipment().catch(() => [] as EquipmentItem[]),
      ]);
      setProducts(p);
      setClips(c);
      setSales(s);
      setAds(a);
      setFootages(f);
      setEquipment(e);
      setError("");
    } catch {
      setError("โหลดข้อมูลไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const onChanged = () => load();
    window.addEventListener("uploads-changed", onChanged);
    return () => window.removeEventListener("uploads-changed", onChanged);
  }, [load]);

  const product = products.find((p) => p.id === id);
  const myClips = useMemo(() => clips.filter((c) => c.product_id === id), [clips, id]);
  const myFootages = useMemo(() => footages.filter((f) => f.product_id === id), [footages, id]);
  const linkedEquip = equipment.find((e) => e.product_id === id);
  const stat = useMemo(
    () => (product ? productStat(product, clips, sales, ads) : null),
    [product, clips, sales, ads]
  );
  const byDate = useMemo(() => {
    const map = new Map<string, Footage[]>();
    for (const f of myFootages) map.set(f.shoot_date, [...(map.get(f.shoot_date) ?? []), f]);
    return Array.from(map.entries());
  }, [myFootages]);
  const clipOpen = clips.find((c) => c.id === clipId);

  async function toggleStatus(f: Footage) {
    const next = f.status === FOOTAGE_STATUSES[0] ? FOOTAGE_STATUSES[1] : FOOTAGE_STATUSES[0];
    try {
      await updateFootage(f.id, { status: next });
      load();
    } catch {
      setError("เปลี่ยนสถานะไม่สำเร็จ");
    }
  }

  async function removeFootage(f: Footage) {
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
      setError("ย้ายไปถังขยะไม่สำเร็จ");
    }
  }

  async function removeProduct() {
    if (!product) return;
    const ok = await confirm({
      title: "ย้ายสินค้าไปถังขยะ?",
      message: `${product.name} จะถูกซ่อนจากรายการ คลิปและยอดขายที่เคยผูกไว้ยังอยู่เหมือนเดิม`,
      confirmLabel: "ย้ายไปถังขยะ",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await trashProduct(product.id);
      router.push("/products");
    } catch {
      setError("ย้ายไปถังขยะไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
  }

  if (loading) return <p className="text-sm text-muted">กำลังโหลด...</p>;
  if (!product || !stat) {
    return (
      <div className="space-y-3">
        {error && <p className="text-sm text-red-600">{error}</p>}
        <p className="text-sm text-muted">ไม่พบสินค้านี้ (อาจถูกลบไปแล้ว)</p>
        <Link href="/products" className="text-sm text-accent hover:underline">
          กลับไปหน้าสินค้า
        </Link>
      </div>
    );
  }

  const good = stat.profit >= 0;
  const from = [product.platform, product.brand].filter(Boolean).join(" · ");
  const pill =
    "inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/60 px-3.5 py-2 text-sm text-muted transition hover:text-ink";

  return (
    <div className="space-y-5">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-sm text-emerald-800">{notice}</p>
      )}

      {/* ข้อมูลสินค้า */}
      <section className="rounded-[28px] border border-white/70 bg-white/55 p-5 shadow-glass backdrop-blur-2xl">
        <div className="flex items-start gap-4">
          <ProductThumb src={product.image_url} alt={product.name} className="h-28 w-28 shrink-0 rounded-3xl" />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold leading-snug">{product.name}</h2>
            <dl className="mt-2 space-y-1 text-sm">
              <div className="flex gap-2">
                <dt className="w-20 shrink-0 text-muted">ราคาที่ซื้อ</dt>
                <dd className="font-medium">{formatBaht(product.sample_cost)}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-20 shrink-0 text-muted">ซื้อจาก</dt>
                <dd className="min-w-0 truncate font-medium">{from || "-"}</dd>
              </div>
            </dl>
            {linkedEquip && (
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
                <Camera className="h-3.5 w-3.5" strokeWidth={1.75} />
                ใช้เป็นอุปกรณ์ด้วย
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {product.product_url && (
            <a href={product.product_url} target="_blank" rel="noreferrer" className={pill}>
              <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
              ลิงก์สินค้า
            </a>
          )}
          <button type="button" onClick={() => setEditingProduct(true)} className={pill}>
            <Pencil className="h-4 w-4" strokeWidth={1.75} />
            แก้ไข
          </button>
          <button type="button" onClick={removeProduct} className={pill + " hover:bg-red-50 hover:text-red-600"}>
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
            ลบ
          </button>
        </div>

        <p className="mt-3 text-[11px] text-muted">
          (กำไรสุทธิของสินค้านี้{" "}
          <span className={good ? "text-emerald-600" : "text-red-600"}>
            {good ? "+" : "-"}
            {formatBaht(Math.abs(stat.profit))}
          </span>
          {" "}· ออเดอร์ {stat.orders} · ค่าคอม {formatBaht(stat.commission)})
        </p>
      </section>

      {/* ปุ่มหลัก */}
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

      {/* คลิป */}
      <section>
        <h3 className="mb-3 flex items-center gap-2 text-base font-semibold">
          <Clapperboard className="h-4 w-4 text-accent" strokeWidth={1.75} />
          คลิปที่ลงงาน ({myClips.length})
        </h3>
        {myClips.length === 0 ? (
          <div className="rounded-3xl bg-white/45 px-4 py-8 text-center">
            <p className="text-sm text-muted">ยังไม่มีคลิปของสินค้านี้</p>
            <p className="text-xs text-muted">กด ลงคลิป ด้านบน ระบบเลือกสินค้านี้ให้แล้ว</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {myClips.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setClipId(c.id)}
                  className="flex w-full items-center gap-4 rounded-3xl border border-white/70 bg-white/55 p-3 text-left transition hover:bg-white/80 active:scale-[0.99]"
                >
                  <CoverImage coverId={c.cover_drive_id} alt={c.title} width={240} className="h-[104px] w-[78px] shrink-0 rounded-2xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{c.title}</span>
                    {c.description && <span className="mt-0.5 line-clamp-2 text-xs text-muted">{c.description}</span>}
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

      {/* ฟุตเทจ */}
      <section>
        <h3 className="mb-3 flex items-center gap-2 text-base font-semibold">
          <Film className="h-4 w-4 text-accent" strokeWidth={1.75} />
          ฟุตเทจ ({myFootages.length})
        </h3>
            {myFootages.length === 0 ? (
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
                              onClick={() => setEditingFootage(f)}
                              className="rounded-full p-2 text-muted transition hover:bg-white hover:text-ink"
                            >
                              <Pencil className="h-4 w-4" strokeWidth={1.75} />
                            </button>
                            <button
                              type="button"
                              aria-label="ลบ"
                              onClick={() => removeFootage(f)}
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

      {editingProduct && (
        <ProductForm
          product={product}
          onCancel={() => setEditingProduct(false)}
          onDone={() => {
            setEditingProduct(false);
            load();
          }}
        />
      )}
      {clipOpen && <ClipDetail clip={clipOpen} onClose={() => setClipId(null)} onChanged={load} />}
      {editingFootage && (
        <EditFootage
          footage={editingFootage}
          onCancel={() => setEditingFootage(null)}
          onDone={() => {
            setEditingFootage(null);
            load();
          }}
        />
      )}
      {dialog}
    </div>
  );
}