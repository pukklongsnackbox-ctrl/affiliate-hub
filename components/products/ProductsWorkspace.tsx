"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { hasDraft } from "@/lib/draft";
import {
  ExternalLink,
  Film,
  LayoutList,
  Pencil,
  PieChart,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import SectionCard from "@/components/ui/SectionCard";
import Tabs from "@/components/ui/Tabs";
import { useConfirm } from "@/components/ui/useConfirm";
import FootageTab from "@/components/footage/FootageTab";
import ProductForm from "@/components/products/ProductForm";
import ProductThumb from "@/components/products/ProductThumb";
import { fetchAds, type Ad } from "@/lib/ads";
import { fetchClips, type Clip } from "@/lib/clips";
import { formatBaht } from "@/lib/equipment";
import { productStat, type ProductStat } from "@/lib/profit";
import {
  fetchProducts,
  trashProduct,
  type Product,
} from "@/lib/products";
import { fetchSales, type Sale } from "@/lib/sales";

type TabKey = "summary" | "list" | "footage";
type Row = { product: Product; stat: ProductStat };

function Tile({
  label,
  value,
  tone,
  hint,
}: {
  label: string;
  value: string;
  tone?: "good" | "bad";
  hint?: string;
}) {
  return (
    <div className="rounded-[28px] border border-white/70 bg-white/50 p-4 shadow-glass backdrop-blur-2xl">
      <div className="text-xs text-muted">{label}</div>
      <div
        className={`mt-1.5 text-xl font-semibold tracking-tight ${
          tone === "good" ? "text-emerald-600" : tone === "bad" ? "text-red-600" : ""
        }`}
      >
        {value}
      </div>
      {hint && <div className="mt-0.5 text-[11px] text-muted">{hint}</div>}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] text-muted">{label}</div>
      <div className="mt-0.5 text-sm font-medium">{value}</div>
    </div>
  );
}

function RankRow({ row, index }: { row: Row; index?: number }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-white/50 px-3 py-2.5">
      {index !== undefined && (
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
          {index + 1}
        </span>
      )}
      <ProductThumb src={row.product.image_url} alt={row.product.name} className="h-10 w-10" />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{row.product.name}</span>
      <span
        className={`shrink-0 text-sm font-semibold ${
          row.stat.profit >= 0 ? "text-emerald-600" : "text-red-600"
        }`}
      >
        {row.stat.profit >= 0 ? "+" : "-"}
        {formatBaht(Math.abs(row.stat.profit))}
      </span>
    </li>
  );
}

export default function ProductsWorkspace() {
  const { confirm, dialog } = useConfirm();
  const [products, setProducts] = useState<Product[]>([]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [ads, setAds] = useState<Ad[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<TabKey>("summary");
  const [formOpen, setFormOpen] = useState(false);
  // undefined = ปิด, null = เปิดอัปโหลดโดยยังไม่เลือกสินค้า, string = เลือกสินค้านั้นไว้ก่อน
  const [uploadFor, setUploadFor] = useState<string | null | undefined>(undefined);
  const [editing, setEditing] = useState<Product | undefined>();

  // ถ้ามีข้อมูลที่กรอกค้างไว้ (เช่นสลับแอปแล้วหน้าถูกโหลดใหม่) ให้เปิดฟอร์มเดิมกลับมาเลย
  useEffect(() => {
    if (hasDraft("product-new")) {
      setFormOpen(true);
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const [p, c, s, a] = await Promise.all([
        fetchProducts(),
        fetchClips(),
        fetchSales(),
        fetchAds(),
      ]);
      setProducts(p);
      setClips(c);
      setSales(s);
      setAds(a);
      setError("");
    } catch {
      setError("โหลดข้อมูลไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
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
    const avgRate = products.length
      ? products.reduce((s, p) => s + p.commission_rate, 0) / products.length
      : 0;
    return { commission, cost, profit: commission - cost, avgRate };
  }, [rows, products]);

  const groups = useMemo(() => {
    const by = (key: (p: Product) => string) => {
      const map = new Map<string, { count: number; commission: number }>();
      for (const r of rows) {
        const k = key(r.product);
        const cur = map.get(k) ?? { count: 0, commission: 0 };
        cur.count += 1;
        cur.commission += r.stat.commission;
        map.set(k, cur);
      }
      return Array.from(map.entries())
        .map(([name, v]) => ({ name, ...v }))
        .sort((a, b) => b.count - a.count);
    };
    return {
      platform: by((p) => p.platform ?? "ไม่ระบุ"),
      brand: by((p) => p.brand ?? "ไม่ระบุ"),
    };
  }, [rows]);

  const losing = rows.filter((r) => r.stat.profit < 0).slice(-3).reverse();
  const winning = rows.filter((r) => r.stat.profit > 0).slice(0, 5);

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

  return (
    <div className="space-y-5">
      {error && <p className="text-sm text-red-600">{error}</p>}

      {products.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="ยังไม่มีสินค้ารีวิว"
          description="บันทึกสินค้าที่รีวิว วางลิงก์แล้วระบบดึงภาพให้ และคำนวณกำไร/ขาดทุนของแต่ละชิ้นจากยอดขายและค่าแอด"
          action={
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" strokeWidth={2} />
              เพิ่มสินค้าชิ้นแรก
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs
              tabs={[
                { value: "summary", label: "สรุป", icon: <PieChart className="h-4 w-4" strokeWidth={1.75} /> },
                { value: "list", label: `รายการสินค้า (${products.length})`, icon: <LayoutList className="h-4 w-4" strokeWidth={1.75} /> },
                { value: "footage", label: "ฟุตเทจ", icon: <Film className="h-4 w-4" strokeWidth={1.75} /> },
              ]}
              value={tab}
              onChange={setTab}
            />
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" strokeWidth={2} />
              เพิ่มสินค้า
            </Button>
          </div>

          {tab === "footage" ? (
            <FootageTab
              products={products}
              uploadFor={uploadFor}
              onUploadOpen={() => setUploadFor(null)}
              onUploadClose={() => setUploadFor(undefined)}
              reloadProducts={load}
            />
          ) : tab === "summary" ? (
            <>
              <div className="rounded-[32px] border border-white/70 bg-white/55 p-6 shadow-glass backdrop-blur-2xl">
                <p className="text-sm text-muted">
                  {totals.profit >= 0 ? "กำไรรวมจากสินค้าทั้งหมด" : "ขาดทุนรวมจากสินค้าทั้งหมด"}
                </p>
                <p
                  className={`mt-1 text-4xl font-semibold tracking-tight ${
                    totals.profit >= 0 ? "text-emerald-600" : "text-red-600"
                  }`}
                >
                  {totals.profit >= 0 ? "+" : "-"}
                  {formatBaht(Math.abs(totals.profit))}
                </p>
                <p className="mt-2 text-sm text-muted">
                  ค่าคอม {formatBaht(totals.commission)} หักต้นทุนสินค้าและค่าแอด {formatBaht(totals.cost)}
                </p>
                <div className="mt-5 grid grid-cols-3 gap-3 border-t border-white/70 pt-4 text-center">
                  <div>
                    <p className="text-xl font-semibold">{products.length}</p>
                    <p className="text-xs text-muted">สินค้าทั้งหมด</p>
                  </div>
                  <div>
                    <p className="text-xl font-semibold text-emerald-600">{rows.filter((r) => r.stat.profit > 0).length}</p>
                    <p className="text-xs text-muted">ทำกำไร</p>
                  </div>
                  <div>
                    <p className="text-xl font-semibold text-red-600">{rows.filter((r) => r.stat.profit < 0).length}</p>
                    <p className="text-xs text-muted">ขาดทุน</p>
                  </div>
                </div>
              </div>

              <SectionCard title="กำไรของแต่ละสินค้า" description="แถบยาว = กำไรหรือขาดทุนมาก เรียงจากดีที่สุด">
                <ul className="space-y-3">
                  {rows.slice(0, 10).map(({ product, stat }) => {
                    const max = Math.max(1, ...rows.map((r) => Math.abs(r.stat.profit)));
                    const width = Math.max(3, (Math.abs(stat.profit) / max) * 100);
                    return (
                      <li key={product.id} className="flex items-center gap-3">
                        <ProductThumb src={product.image_url} alt={product.name} className="h-11 w-11 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-sm font-medium">{product.name}</span>
                            <span
                              className={`shrink-0 text-sm font-semibold ${
                                stat.profit >= 0 ? "text-emerald-600" : "text-red-600"
                              }`}
                            >
                              {stat.profit >= 0 ? "+" : "-"}
                              {formatBaht(Math.abs(stat.profit))}
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/80">
                            <div
                              className={`h-full rounded-full ${stat.profit >= 0 ? "bg-emerald-400" : "bg-red-400"}`}
                              style={{ width: `${width}%` }}
                            />
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {rows.length > 10 && (
                  <p className="mt-4 text-xs text-muted">แสดง 10 อันดับแรก ดูทั้งหมดที่แท็บ รายการสินค้า</p>
                )}
              </SectionCard>

              <div className="flex flex-wrap gap-2">
                {groups.platform.map((g) => (
                  <span
                    key={g.name}
                    className="rounded-full border border-white/70 bg-white/55 px-3.5 py-1.5 text-xs text-muted shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]"
                  >
                    {g.name} · {g.count} ชิ้น · ค่าคอม {formatBaht(g.commission)}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <SectionCard title="รายการสินค้า" description="เรียงจากทำกำไรมากที่สุดลงมา">
              <ul className="space-y-3">
                {rows.map(({ product, stat }) => (
                  <li
                    key={product.id}
                    className="rounded-3xl border border-white/70 bg-white/50 p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]"
                  >
                    <div className="flex items-start gap-3">
                      <ProductThumb src={product.image_url} alt={product.name} className="h-20 w-20" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold">{product.name}</p>
                          <span
                            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                              stat.profit >= 0
                                ? "bg-emerald-100/80 text-emerald-700"
                                : "bg-red-100/80 text-red-700"
                            }`}
                          >
                            {stat.profit >= 0 ? "กำไร " : "ขาดทุน "}
                            {formatBaht(Math.abs(stat.profit))}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          {[product.brand, product.platform].filter(Boolean).join(" · ") ||
                            "ยังไม่ระบุแบรนด์/แพลตฟอร์ม"}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          ซื้อมารีวิว {formatBaht(product.sample_cost)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-3 sm:grid-cols-6">
                      <Metric label="คลิป" value={`${stat.clips}`} />
                      <Metric label="ออเดอร์" value={`${stat.orders}`} />
                      <Metric label="ยอดขาย" value={formatBaht(stat.salesAmount)} />
                      <Metric label="ค่าคอม" value={formatBaht(stat.commission)} />
                      <Metric label="ต้นทุนสินค้า" value={formatBaht(stat.sampleCost)} />
                      <Metric label="ค่าแอด" value={formatBaht(stat.adCost)} />
                    </div>

                    <div className="mt-3 flex items-center justify-end gap-1">
                      {product.product_url && (
                        <a
                          href={product.product_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted transition hover:bg-white hover:text-ink"
                        >
                          <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                          เปิดลิงก์
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setTab("footage");
                          setUploadFor(product.id);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted transition hover:bg-white hover:text-ink"
                      >
                        <Film className="h-3.5 w-3.5" strokeWidth={1.75} />
                        ฟุตเทจ
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(product)}
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted transition hover:bg-white hover:text-ink"
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                        แก้ไข
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTrash(product)}
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                        ลบ
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}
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