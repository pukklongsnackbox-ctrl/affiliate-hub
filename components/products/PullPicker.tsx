"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import Modal from "@/components/ui/Modal";
import ProductThumb from "@/components/products/ProductThumb";

export type PullItem = {
  id: string;
  name: string;
  image: string | null;
  sub?: string;
};

type Props = {
  title: string;
  description?: string;
  items: PullItem[];
  emptyText: string;
  onPick: (id: string) => void;
  onClose: () => void;
};

// หน้าต่างเลือกรายการ (มีรูป ชื่อ และรายละเอียดย่อย) ใช้เลือกอุปกรณ์/สินค้าที่จะดึงมาใช้
export default function PullPicker({ title, description, items, emptyText, onPick, onClose }: Props) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? items.filter((i) => i.name.toLowerCase().includes(s)) : items;
  }, [items, q]);

  return (
    <Modal title={title} description={description} onClose={onClose}>
      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{emptyText}</p>
      ) : (
        <div className="space-y-3">
          {items.length > 6 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" strokeWidth={1.75} />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="ค้นหาชื่อ"
                className="w-full rounded-2xl border border-white/70 bg-white/70 py-2.5 pl-11 pr-4 text-sm outline-none focus:border-accent focus:ring-4 focus:ring-accent/10"
              />
            </div>
          )}
          <ul className="space-y-2">
            {shown.map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={() => onPick(i.id)}
                  className="flex w-full items-center gap-3 rounded-3xl border border-white/70 bg-white/60 p-2.5 text-left transition hover:bg-white/85 active:scale-[0.99]"
                >
                  <ProductThumb src={i.image} alt={i.name} className="h-14 w-14 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{i.name}</span>
                    {i.sub && <span className="block truncate text-xs text-muted">{i.sub}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}