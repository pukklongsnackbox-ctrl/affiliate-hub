"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Pencil, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { hasDraft } from "@/lib/draft";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Select from "@/components/ui/Select";
import { useConfirm } from "@/components/ui/useConfirm";
import EquipmentForm from "@/components/equipment/EquipmentForm";
import ProductThumb from "@/components/products/ProductThumb";
import { formatDate } from "@/lib/format";
import { fetchEquipment, formatBaht, trashEquipment, type EquipmentItem } from "@/lib/equipment";

export default function EquipmentWorkspace() {
  const router = useRouter();
  const { confirm, dialog } = useConfirm();
  const [items, setItems] = useState<EquipmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<EquipmentItem | undefined>();
  const [categoryFilter, setCategoryFilter] = useState("");

  // มีข้อมูลที่กรอกค้างไว้ -> กลับไปหน้าเพิ่มอุปกรณ์ต่อ
  useEffect(() => {
    if (hasDraft("equipment-new")) router.push("/equipment/new");
  }, [router]);

  const load = useCallback(async () => {
    try {
      setItems(await fetchEquipment());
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

  const total = useMemo(() => items.reduce((sum, i) => sum + i.price, 0), [items]);

  const categories = useMemo(() => Array.from(new Set(items.map((i) => i.category))), [items]);

  const shown = categoryFilter ? items.filter((i) => i.category === categoryFilter) : items;

  async function handleTrash(item: EquipmentItem) {
    const ok = await confirm({
      title: "ย้ายอุปกรณ์ไปถังขยะ?",
      message: `${item.name} จะถูกซ่อนจากรายการและไม่นับในยอดรวม ข้อมูลยังไม่ถูกลบถาวร`,
      confirmLabel: "ย้ายไปถังขยะ",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await trashEquipment(item.id);
      load();
    } catch {
      setError("ย้ายไปถังขยะไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
  }

  if (loading) return <p className="text-sm text-muted">กำลังโหลด...</p>;

  return (
    <div className="space-y-4">
      {error && <p className="text-sm text-red-600">{error}</p>}

      {items.length === 0 ? (
        <EmptyState
          icon={Camera}
          title="ยังไม่มีอุปกรณ์"
          description="บันทึกของที่ซื้อมาทำช่อง ระบบจะรวมเงินที่ลงทุนให้"
          action={
            <Button href="/equipment/new">
              <Plus className="h-4 w-4" strokeWidth={2} />
              เพิ่มอุปกรณ์ชิ้นแรก
            </Button>
          }
        />
      ) : (
        <>
          {/* แดชบอร์ดเล็ก: จำนวน + เงินรวม */}
          <div className="rounded-[28px] border border-white/70 bg-white/55 p-4 shadow-glass backdrop-blur-2xl">
            <p className="text-xs text-muted">เงินลงทุนอุปกรณ์</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] text-muted">อุปกรณ์ทั้งหมด</p>
                <p className="mt-0.5 text-lg font-semibold tracking-tight">{items.length} ชิ้น</p>
              </div>
              <div>
                <p className="text-[11px] text-muted">รวมเป็นเงิน</p>
                <p className="mt-0.5 text-lg font-semibold tracking-tight">{formatBaht(total)}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <h2 className="text-base font-semibold">รายการอุปกรณ์</h2>
            <Button href="/equipment/new">
              <Plus className="h-4 w-4" strokeWidth={2} />
              เพิ่มอุปกรณ์
            </Button>
          </div>

          {categories.length > 1 && (
            <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="">ทุกหมวดหมู่</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          )}

          <ul className="divide-y divide-white/60 overflow-hidden rounded-[28px] border border-white/70 bg-white/50 shadow-glass backdrop-blur-2xl">
            {shown.map((item) => (
              <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                <ProductThumb src={item.image_url} alt={item.name} className="h-12 w-12 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{item.name}</p>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {item.category}
                    {item.purchase_channel ? ` · ${item.purchase_channel}` : ""} · {formatDate(item.purchase_date)}
                  </p>
                  {item.product_id && (
                    <Link
                      href={`/products/view?id=${item.product_id}`}
                      className="mt-1 inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent"
                    >
                      <ShoppingBag className="h-3 w-3" strokeWidth={1.75} />
                      ใช้เป็นสินค้ารีวิวด้วย
                    </Link>
                  )}
                </div>
                <span className="shrink-0 text-sm font-semibold">{formatBaht(item.price)}</span>
                <span className="flex shrink-0 items-center">
                  <button
                    type="button"
                    aria-label="แก้ไข"
                    onClick={() => setEditing(item)}
                    className="rounded-full p-2 text-muted transition hover:bg-white hover:text-ink"
                  >
                    <Pencil className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    aria-label="ลบ"
                    onClick={() => handleTrash(item)}
                    className="rounded-full p-2 text-muted transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {editing && (
        <EquipmentForm
          key={editing.id}
          item={editing}
          onCancel={() => setEditing(undefined)}
          onDone={() => {
            setEditing(undefined);
            load();
          }}
        />
      )}
      {dialog}
    </div>
  );
}