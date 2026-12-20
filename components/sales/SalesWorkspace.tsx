"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { hasDraft } from "@/lib/draft";
import { Pencil, Plus, Trash2, TrendingUp, Upload } from "lucide-react";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import SectionCard from "@/components/ui/SectionCard";
import Select from "@/components/ui/Select";
import { useConfirm } from "@/components/ui/useConfirm";
import ImportSales from "@/components/sales/ImportSales";
import SaleForm from "@/components/sales/SaleForm";
import { fetchClips, type Clip } from "@/lib/clips";
import { monthLabel } from "@/lib/clipStats";
import { formatBaht } from "@/lib/equipment";
import { formatDate } from "@/lib/format";
import { commissionByClip } from "@/lib/profit";
import { fetchProducts, type Product } from "@/lib/products";
import {
  assignSale,
  fetchSales,
  monthOfSale,
  trashSale,
  type Sale,
} from "@/lib/sales";

const PAGE = 30;

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[28px] border border-white/70 bg-white/50 p-4 shadow-glass backdrop-blur-2xl">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1.5 text-xl font-semibold tracking-tight">{value}</div>
    </div>
  );
}

type Mode = "none" | "form" | "import";

export default function SalesWorkspace() {
  const { confirm, dialog } = useConfirm();
  const [sales, setSales] = useState<Sale[]>([]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mode, setMode] = useState<Mode>("none");
  const [editing, setEditing] = useState<Sale | undefined>();

  // ถ้ามีข้อมูลที่กรอกค้างไว้ (เช่นสลับแอปแล้วหน้าถูกโหลดใหม่) ให้เปิดฟอร์มเดิมกลับมาเลย
  useEffect(() => {
    if (hasDraft("sale-new")) {
      setMode("form");
    }
  }, []);
  const [month, setMonth] = useState("");
  const [onlyUnlinked, setOnlyUnlinked] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  const load = useCallback(async () => {
    try {
      const [s, c, p] = await Promise.all([
        fetchSales(),
        fetchClips(),
        fetchProducts(),
      ]);
      setSales(s);
      setClips(c);
      setProducts(p);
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

  const months = useMemo(
    () =>
      Array.from(new Set(sales.map(monthOfSale))).sort((a, b) =>
        b.localeCompare(a)
      ),
    [sales]
  );

  const filtered = useMemo(
    () =>
      sales.filter(
        (s) =>
          (!month || monthOfSale(s) === month) &&
          (!onlyUnlinked || !s.clip_id)
      ),
    [sales, month, onlyUnlinked]
  );

  const totals = useMemo(
    () => ({
      orders: filtered.reduce((s, x) => s + x.orders, 0),
      amount: filtered.reduce((s, x) => s + x.sales_amount, 0),
      commission: filtered.reduce((s, x) => s + x.commission_amount, 0),
    }),
    [filtered]
  );

  const topClips = useMemo(() => {
    const byClip = commissionByClip(filtered);
    return Array.from(byClip.entries())
      .map(([id, commission]) => ({
        clip: clips.find((c) => c.id === id),
        commission,
      }))
      .filter((x) => x.clip)
      .sort((a, b) => b.commission - a.commission)
      .slice(0, 5);
  }, [filtered, clips]);

  const clipName = (id: string | null) =>
    clips.find((c) => c.id === id)?.title ?? null;
  const productName = (id: string | null) =>
    products.find((p) => p.id === id)?.name ?? null;

  async function handleAssign(sale: Sale, clipId: string) {
    const clip = clips.find((c) => c.id === clipId);
    try {
      await assignSale(sale.id, clipId || null, sale.product_id ?? clip?.product_id ?? null);
      load();
    } catch {
      setError("ผูกคลิปไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
  }

  async function handleTrash(sale: Sale) {
    const ok = await confirm({
      title: "ย้ายรายการนี้ไปถังขยะ?",
      message: `ยอดขาย ${formatBaht(sale.sales_amount)} วันที่ ${formatDate(sale.order_date)} จะถูกซ่อนและไม่นับในยอดรวม`,
      confirmLabel: "ย้ายไปถังขยะ",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await trashSale(sale.id);
      load();
    } catch {
      setError("ย้ายไปถังขยะไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
  }

  if (loading) return <p className="text-sm text-muted">กำลังโหลด...</p>;

  const toolbar = (
    <div className="flex flex-wrap justify-end gap-3">
      <Button variant="secondary" onClick={() => setMode("import")}>
        <Upload className="h-4 w-4" strokeWidth={1.75} />
        นำเข้าจาก CSV
      </Button>
      <Button
        onClick={() => {
          setEditing(undefined);
          setMode("form");
        }}
      >
        <Plus className="h-4 w-4" strokeWidth={2} />
        เพิ่มยอดขายเอง
      </Button>
    </div>
  );

  return (
    <div className="space-y-5">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      {toolbar}

      {mode === "form" && (
        <SaleForm
          key={editing?.id ?? "new"}
          sale={editing}
          clips={clips}
          products={products}
          onCancel={() => setMode("none")}
          onDone={() => {
            setMode("none");
            load();
          }}
        />
      )}

      {mode === "import" && (
        <ImportSales
          clips={clips}
          products={products}
          onCancel={() => setMode("none")}
          onDone={(message) => {
            setMode("none");
            setNotice(message);
            load();
          }}
        />
      )}

      {sales.length === 0 ? (
        <EmptyState
          icon={TrendingUp}
          title="ยังไม่มียอดขาย"
          description="นำเข้ารายงานจาก Shopee (CSV) หรือกรอกเอง ระบบจะบอกว่าคลิปไหนทำเงินและแต่ละสินค้ากำไรเท่าไหร่"
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-full sm:w-56">
              <Select
                value={month}
                onChange={(e) => {
                  setMonth(e.target.value);
                  setLimit(PAGE);
                }}
                aria-label="เลือกเดือน"
              >
                <option value="">ทุกเดือน</option>
                {months.map((m) => (
                  <option key={m} value={m}>
                    {monthLabel(m)}
                  </option>
                ))}
              </Select>
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-muted">
              <input
                type="checkbox"
                checked={onlyUnlinked}
                onChange={(e) => {
                  setOnlyUnlinked(e.target.checked);
                  setLimit(PAGE);
                }}
                className="h-4 w-4 accent-[#4a6cf0]"
              />
              เฉพาะที่ยังไม่ผูกคลิป
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Tile label="ออเดอร์" value={`${totals.orders}`} />
            <Tile label="ยอดขาย" value={formatBaht(totals.amount)} />
            <Tile label="ค่าคอมที่ได้" value={formatBaht(totals.commission)} />
          </div>

          {topClips.length > 0 && (
            <SectionCard
              title="คลิปที่ทำเงินสูงสุด"
              description="จัดอันดับจากค่าคอมในช่วงที่เลือก"
            >
              <ol className="space-y-2">
                {topClips.map((t, i) => (
                  <li
                    key={t.clip!.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-white/50 px-4 py-3 text-sm"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
                        {i + 1}
                      </span>
                      <span className="truncate font-medium">{t.clip!.title}</span>
                      {t.clip!.description && (
                        <span className="hidden truncate text-xs text-muted sm:inline">
                          {t.clip!.description}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 font-semibold">
                      {formatBaht(t.commission)}
                    </span>
                  </li>
                ))}
              </ol>
            </SectionCard>
          )}

          <SectionCard
            title="รายการยอดขาย"
            description={`ทั้งหมด ${filtered.length} รายการ`}
          >
            {filtered.length === 0 ? (
              <p className="text-sm text-muted">ไม่มีรายการในตัวกรองนี้</p>
            ) : (
              <ul className="space-y-3">
                {filtered.slice(0, limit).map((s) => (
                  <li
                    key={s.id}
                    className="rounded-3xl border border-white/70 bg-white/50 p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-semibold">
                          {formatDate(s.order_date)}
                          {s.platform && (
                            <span className="ml-2 text-xs font-normal text-muted">
                              {s.platform}
                            </span>
                          )}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {productName(s.product_id) ?? "ไม่ระบุสินค้า"} ·{" "}
                          {s.orders} ออเดอร์ · ยอดขาย {formatBaht(s.sales_amount)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-base font-semibold text-emerald-600">
                          +{formatBaht(s.commission_amount)}
                        </p>
                        <p className="text-[11px] text-muted">ค่าคอม</p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                      {s.clip_id ? (
                        <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
                          {clipName(s.clip_id) ?? "คลิป (ถูกลบแล้ว)"}
                        </span>
                      ) : (
                        <div className="w-full sm:w-64">
                          <Select
                            value=""
                            onChange={(e) => handleAssign(s, e.target.value)}
                            aria-label="ผูกกับคลิป"
                            className="!py-2 text-xs"
                          >
                            <option value="">ผูกกับคลิป...</option>
                            {clips.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.title}
                              </option>
                            ))}
                          </Select>
                        </div>
                      )}
                      <span className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(s);
                            setMode("form");
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted transition hover:bg-white hover:text-ink"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                          แก้ไข
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTrash(s)}
                          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted transition hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                          ลบ
                        </button>
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {filtered.length > limit && (
              <div className="mt-4 flex justify-center">
                <Button variant="secondary" onClick={() => setLimit(limit + PAGE)}>
                  แสดงเพิ่ม
                </Button>
              </div>
            )}
          </SectionCard>
        </>
      )}
      {dialog}
    </div>
  );
}