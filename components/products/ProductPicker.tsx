"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import ProductThumb from "@/components/products/ProductThumb";
import PullPicker from "@/components/products/PullPicker";
import { formatBaht } from "@/lib/equipment";
import type { Product } from "@/lib/products";

type Props = {
  products: Product[];
  value: string; // id สินค้า ("" = ไม่ระบุ)
  onChange: (id: string) => void;
  disabled?: boolean;
};

// เลือกสินค้าแบบมีรูปโชว์ (กันสับสนเวลามีสินค้าชื่อเดียวกันแต่หน้าตาไม่เหมือนกัน)
export default function ProductPicker({ products, value, onChange, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const current = products.find((p) => p.id === value);

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-2xl border border-white/70 bg-white/70 p-2.5 text-left transition hover:bg-white disabled:opacity-60"
      >
        {current ? (
          <ProductThumb src={current.image_url} alt={current.name} className="h-12 w-12 shrink-0" />
        ) : (
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-xs text-muted">ไม่ระบุ</span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{current ? current.name : "ไม่ระบุสินค้า"}</span>
          <span className="block truncate text-xs text-muted">
            {current ? `${current.platform ?? ""}${current.platform ? " · " : ""}ซื้อมารีวิว ${formatBaht(current.sample_cost)}` : "กดเพื่อเลือกสินค้า"}
          </span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
      </button>

      {open && (
        <PullPicker
          title="เลือกสินค้า"
          description="ดูรูปประกอบการเลือก กันสับสนสินค้าชื่อซ้ำกัน"
          items={[
            { id: "", name: "ไม่ระบุสินค้า", image: null },
            ...products.map((p) => ({
              id: p.id,
              name: p.name,
              image: p.image_url,
              sub: `${p.platform ?? "-"} · ซื้อมารีวิว ${formatBaht(p.sample_cost)}${p.id === value ? " · เลือกอยู่" : ""}`,
            })),
          ]}
          emptyText="ยังไม่มีสินค้า"
          onPick={(id) => {
            onChange(id);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}