"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { hasDraft } from "@/lib/draft";
import { Camera, ChevronRight, Film, Plus, ShoppingBag } from "lucide-react";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import { useConfirm } from "@/components/ui/useConfirm";
import ProductForm from "@/components/products/ProductForm";
import ProductThumb from "@/components/products/ProductThumb";
import { fetchAds, type Ad } from "@/lib/ads";
import { fetchClips, type Clip } from "@/lib/clips";
import { fetchFootages, type Footage } from "@/lib/footage";
import { fetchEquipment, formatBaht, type EquipmentItem } from "@/lib/equipment";
import { productStat, type ProductStat } from "@/lib/profit";
import { fetchProducts, trashProduct, type Product } from "@/lib/products";
import { fetchSales, type Sale } from "@/lib/sales";

type Row = { product: Product; stat: ProductStat };

function Stat({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] text-muted">{label}</p>
      <p
        className={`mt-0.5 truncate text-lg font-semibold tracking-tight ${
          tone === "good" ? "text-emerald-600" : tone === "bad" ? "text-red-600" : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}

export default function ProductsWorkspace() {
  const router = useRouter();
  const { confirm, dialog } = useConfirm();
  const [products, setProducts] = useState<Product[]>([]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [ads, setAds] = useState<Ad[]>([]);
  const [footages, setFootages] = useState<Footage[]>([]);
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<Product | undefined>();

  useEffect(() => {
    // มีข้อมูลที่กรอกค้างไว้ -> เปิดฟอร์มเดิมกลับมา
    if (hasDraft("product-new")) setFormOpen(true);
    // กลับมาจากหน้าเพิ่มคลิป/ฟุตเทจ: แสดงข้อความแจ้ง และเปิดสินค้านั้นต่อ
    try {
      const saved = sessionStorage.getItem("clip-notice");
      if (saved) {
        setNotice(saved);
        sessionStorage.removeItem("clip-notice");
      }
      const open = new URLSearchParams(window.location.search).get("open");
      if (open) router.replace(`/products/view?id=${encodeURIComponent(open)}`);
    } catch {
      // ไม่เป็นไร
    }
  }, [router]);

  const load = useCallback(async () => {
    try {
      const [p, c, s, a, f, eq] = await Promise.all([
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
      setEquipment(eq);
      setError("");
    } catch {
      setError("โหลดข้อมูลไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const onChanged = () => load(); // อัปโหลดเบื้องหลังเสร็จ -> รีเฟรช
    window.addEventListener("uploads-changed", onChanged);
    return () => window.removeEventListener("uploads-changed", onChanged);
  }, [load]);

  const rows: Row[] = useMemo(
    () =>
      products
        .map((product) => ({ product, stat: productStat(product, clips, sales, ads) }))
        .sort((a, b) => b.stat.profit - a.stat.profit),
    [products, clips, sales, ads]
  );

  const totals = useMemo(() => {
    const commission = rows.reduce((s, r) => s + r.stat.commission, 0);
    const cost = rows.reduce((s, r) => s + r.stat.sampleCost + r.stat.adCost, 0);
    const value = products.reduce((s, p) => s + (p.sample_cost ?? 0), 0);
    return { profit: commission - cost, value };
  }, [rows, products]);


  function openNew() {
    setEditing(undefined);
    setFormOpen(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setFormOpen(true);
  }

  async function handleTrash(product: Product) {
    const ok = await confirm({
      title: "ย้ายสินค้าไปถังขยะ?",
      message: `${product.name} จะถูกซ่อนจากรายการ คลิปและยอดขายที่เคยผูกไว้ยังอยู่เหมือนเดิม`,
      confirmLabel: "ย้ายไปถังขยะ",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await trashProduct(product.id);
      load();
    } catch {
      setError("ย้ายไปถังขยะไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
  }

  if (loading) return <p className="text-sm text-muted">กำลังโหลด...</p>;

  const good = totals.profit >= 0;

  return (
    <div className="space-y-4">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-sm text-emerald-800">{notice}</p>
      )}

      {products.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="ยังไม่มีสินค้ารีวิว"
          description="บันทึกสินค้าที่รีวิว วางลิงก์แล้วระบบดึงภาพให้ แล้วเพิ่มฟุตเทจและคลิปได้จากสินค้านั้นเลย"
          action={
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" strokeWidth={2} />
              เพิ่มสินค้าชิ้นแรก
            </Button>
          }
        />
      ) : (
        <>
          {/* แดชบอร์ดเล็ก กดเพื่อดูรายละเอียดอีกหน้า */}
          <Link
            href="/products/summary"
            className="block rounded-[28px] border border-white/70 bg-white/55 p-4 shadow-glass backdrop-blur-2xl transition active:scale-[0.99]"
          >
            <div className="flex items-center justify-between text-xs text-muted">
              <span>ภาพรวมสินค้า</span>
              <span className="inline-flex items-center gap-0.5 text-accent">
                ดูรายละเอียด
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3">
              <Stat label="สินค้าทั้งหมด" value={`${products.length} ชิ้น`} />
              <Stat label="มูลค่าที่ซื้อมา" value={formatBaht(totals.value)} />
              <Stat
                label={good ? "กำไรรวม" : "ขาดทุนรวม"}
                value={`${good ? "+" : "-"}${formatBaht(Math.abs(totals.profit))}`}
                tone={good ? "good" : "bad"}
              />
            </div>
          </Link>

          <div className="flex items-center justify-between gap-3 pt-1">
            <h2 className="text-base font-semibold">รายการสินค้า</h2>
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" strokeWidth={2} />
              เพิ่มสินค้า
            </Button>
          </div>

          <ul className="divide-y divide-white/60 overflow-hidden rounded-[28px] border border-white/70 bg-white/50 shadow-glass backdrop-blur-2xl">
            {rows.map(({ product, stat }) => {
              const isEquip = equipment.some((e) => e.product_id === product.id);
              const fCount = footages.filter((f) => f.product_id === product.id).length;
              return (
                <li key={product.id}>
                  <button
                    type="button"
                    onClick={() => router.push(`/products/view?id=${product.id}`)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-white/60 active:bg-white/80"
                  >
                    <ProductThumb src={product.image_url} alt={product.name} className="h-14 w-14 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{product.name}</span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                        <Film className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                        ฟุตเทจ {fCount} · คลิป {stat.clips}
                      </span>
                      {isEquip && (
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent">
                          <Camera className="h-3 w-3" strokeWidth={1.75} />
                          ใช้เป็นอุปกรณ์ด้วย
                        </span>
                      )}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {formOpen && (
        <ProductForm
          key={editing?.id ?? "new"}
          product={editing}
          onCancel={() => setFormOpen(false)}
          onDone={() => {
            setFormOpen(false);
            load();
          }}
        />
      )}
      {dialog}
    </div>
  );
}