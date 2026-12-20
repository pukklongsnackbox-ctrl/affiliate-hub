"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { hasDraft } from "@/lib/draft";
import { Camera, LayoutDashboard, LayoutList, Pencil, Plus, Trash2 } from "lucide-react";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import SectionCard from "@/components/ui/SectionCard";
import Tabs from "@/components/ui/Tabs";
import { useConfirm } from "@/components/ui/useConfirm";
import EquipmentForm from "@/components/equipment/EquipmentForm";
import { formatDate } from "@/lib/format";
import {
  fetchEquipment,
  formatBaht,
  shareOf,
  trashEquipment,
  type EquipmentItem,
} from "@/lib/equipment";

// สีพาสเทลประจำหมวดหมู่ (วนใช้ตามลำดับ)
const TONES = [
  { bar: "#a5a8f0", soft: "#eceeff", text: "#4b4ec0" },
  { bar: "#8fd9c6", soft: "#dff5ee", text: "#23745f" },
  { bar: "#f5b78a", soft: "#ffeede", text: "#9a5522" },
  { bar: "#f2a6c4", soft: "#fde7f0", text: "#a23c68" },
  { bar: "#9cc9f0", soft: "#e3f1fd", text: "#2b6a9e" },
  { bar: "#d7c06e", soft: "#fbf3d5", text: "#7d6a14" },
];

function MiniTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl border border-white/70 bg-white/55 px-4 py-3 shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 truncate text-base font-semibold">{value}</div>
    </div>
  );
}

type TabKey = "dashboard" | "list";

export default function EquipmentWorkspace() {
  const { confirm, dialog } = useConfirm();
  const [items, setItems] = useState<EquipmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EquipmentItem | undefined>();

  // ถ้ามีข้อมูลที่กรอกค้างไว้ (เช่นสลับแอปแล้วหน้าถูกโหลดใหม่) ให้เปิดฟอร์มเดิมกลับมาเลย
  useEffect(() => {
    if (hasDraft("equipment-new")) {
      setFormOpen(true);
    }
  }, []);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [tab, setTab] = useState<TabKey>("dashboard");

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

  const total = useMemo(
    () => items.reduce((sum, i) => sum + i.price, 0),
    [items]
  );

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const i of items) {
      map.set(i.category, (map.get(i.category) ?? 0) + i.price);
    }
    return Array.from(map.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [items]);

  const toneOf = (category: string) => {
    const index = byCategory.findIndex((c) => c.category === category);
    return TONES[(index < 0 ? 0 : index) % TONES.length];
  };

  const shownItems = categoryFilter
    ? items.filter((i) => i.category === categoryFilter)
    : items;

  const latest = items[0]; // เรียงวันที่ซื้อใหม่สุดมาก่อนแล้ว

  function openNew() {
    setEditing(undefined);
    setFormOpen(true);
  }

  function openEdit(item: EquipmentItem) {
    setEditing(item);
    setFormOpen(true);
  }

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
    <div className="space-y-5">
      {error && <p className="text-sm text-red-600">{error}</p>}

      {items.length === 0 ? (
        <EmptyState
          icon={Camera}
          title="ยังไม่มีอุปกรณ์"
          description="เริ่มบันทึกของที่ซื้อมาทำช่อง ระบบจะรวมเงินที่ลงทุนและบอกสัดส่วนให้"
          action={
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" strokeWidth={2} />
              เพิ่มอุปกรณ์ชิ้นแรก
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs
              tabs={[
                { value: "dashboard", label: "แดชบอร์ด", icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.75} /> },
                { value: "list", label: `รายการอุปกรณ์ (${items.length})`, icon: <LayoutList className="h-4 w-4" strokeWidth={1.75} /> },
              ]}
              value={tab}
              onChange={setTab}
            />
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" strokeWidth={2} />
              เพิ่มอุปกรณ์
            </Button>
          </div>

          {tab === "dashboard" ? (
            <>
          {/* สรุปเงินลงทุน */}
          <section className="rounded-[32px] border border-white/70 bg-gradient-to-br from-[#c7d2fe]/60 via-white/40 to-[#a7f3d0]/50 p-6 shadow-glass backdrop-blur-2xl md:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm text-muted">
                  เงินที่ใช้ซื้ออุปกรณ์ไปแล้วทั้งหมด
                </p>
                <p className="mt-2 text-4xl font-semibold tracking-tight md:text-5xl">
                  {formatBaht(total)}
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <MiniTile label="จำนวนอุปกรณ์" value={`${items.length} ชิ้น`} />
              <MiniTile
                label="ราคาเฉลี่ยต่อชิ้น"
                value={formatBaht(Math.round(total / items.length))}
              />
              <MiniTile
                label="ซื้อล่าสุด"
                value={latest ? formatDate(latest.purchase_date) : "-"}
              />
            </div>
          </section>

          {/* สัดส่วนตามหมวดหมู่ */}
          <SectionCard
            title="เงินไปอยู่กับอะไรบ้าง"
            description="สัดส่วนของเงินลงทุนแยกตามหมวดหมู่"
          >
            <div className="space-y-4">
              {byCategory.map((c) => {
                const pct = shareOf(c.amount, total);
                const tone = toneOf(c.category);
                return (
                  <div key={c.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{c.category}</span>
                      <span className="text-muted">
                        {formatBaht(c.amount)} · {pct}%
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-white/80">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(pct, 100)}%`,
                          backgroundColor: tone.bar,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </SectionCard>

            </>
          ) : (
            <>
          {/* รายการ */}
          <SectionCard title="รายการอุปกรณ์">
            <div className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0">
              {["", ...byCategory.map((c) => c.category)].map((name) => (
                <button
                  key={name || "all"}
                  type="button"
                  onClick={() => setCategoryFilter(name)}
                  className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition ${
                    categoryFilter === name
                      ? "border-accent bg-accent-soft font-medium text-accent"
                      : "border-line bg-surface text-muted hover:text-ink"
                  }`}
                >
                  {name || "ทั้งหมด"}
                </button>
              ))}
            </div>

            <ul className="space-y-3">
              {shownItems.map((item) => {
                const pct = shareOf(item.price, total);
                const tone = toneOf(item.category);
                return (
                  <li
                    key={item.id}
                    className="rounded-3xl border border-white/70 bg-white/50 p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {item.name}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                          <span
                            className="rounded-full px-2.5 py-0.5 font-medium"
                            style={{
                              backgroundColor: tone.soft,
                              color: tone.text,
                            }}
                          >
                            {item.category}
                          </span>
                          {item.purchase_channel && (
                            <span>{item.purchase_channel}</span>
                          )}
                          <span>{formatDate(item.purchase_date)}</span>
                        </div>
                        {item.note && (
                          <p className="mt-1.5 text-xs text-muted">
                            {item.note}
                          </p>
                        )}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-base font-semibold">
                          {formatBaht(item.price)}
                        </p>
                        <p className="text-xs text-muted">{pct}% ของทั้งหมด</p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs text-muted transition hover:bg-white hover:text-ink"
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                        แก้ไข
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTrash(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs text-muted transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                        ลบ
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </SectionCard>
            </>
          )}
        </>
      )}
      {formOpen && (
        <EquipmentForm
          key={editing?.id ?? "new"}
          item={editing}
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