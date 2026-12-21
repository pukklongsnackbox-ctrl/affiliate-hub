"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search, Video, X } from "lucide-react";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Select from "@/components/ui/Select";
import ClipDetail from "@/components/posts/ClipDetail";
import CoverImage from "@/components/posts/CoverImage";
import StatusBadge from "@/components/posts/StatusBadge";
import { CLIP_STATUSES } from "@/config/settings";
import { formatDateTime } from "@/lib/format";
import type { Clip } from "@/lib/clips";
import type { Product } from "@/lib/products";

type Props = {
  clips: Clip[];
  products: Product[];
  onChanged: () => void;
};

type Sort = "newest" | "oldest" | "publish";

const dayOf = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// แท็บคลังคลิป: การ์ดคลิปทั้งหมด กรองตามสินค้า สถานะ วันที่ลง หรือค้นหา
export default function LibraryTab({ clips, products, onChanged }: Props) {
  const [search, setSearch] = useState("");
  const [productId, setProductId] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const productName = (id: string | null) => products.find((p) => p.id === id)?.name;

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = clips.filter((c) => {
      if (productId && c.product_id !== productId) return false;
      if (status && c.status !== status) return false;
      if (from || to) {
        if (!c.publish_at) return false;
        const d = dayOf(c.publish_at);
        if (from && d < from) return false;
        if (to && d > to) return false;
      }
      if (q) {
        const text = `${c.title} ${c.description ?? ""} ${c.caption ?? ""} ${productName(c.product_id) ?? ""}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
    const t = (v: string) => new Date(v).getTime();
    if (sort === "oldest") return list.sort((a, b) => t(a.created_at) - t(b.created_at));
    if (sort === "publish")
      return list.sort((a, b) => {
        if (!a.publish_at && !b.publish_at) return 0;
        if (!a.publish_at) return 1;
        if (!b.publish_at) return -1;
        return t(a.publish_at) - t(b.publish_at);
      });
    return list.sort((a, b) => t(b.created_at) - t(a.created_at));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clips, products, search, productId, status, from, to, sort]);

  const filtering = Boolean(search.trim() || productId || status || from || to);
  const selected = clips.find((c) => c.id === selectedId);
  const label = "mb-1 block text-xs text-muted";

  if (clips.length === 0) {
    return (
      <EmptyState
        icon={Video}
        title="ยังไม่มีคลิป"
        description="กด เพิ่มคลิป เพื่อบันทึกคลิปแรก คลิปทั้งหมดจะมาอยู่ที่นี่เป็นการ์ด"
        action={
          <Button href="/posts/new">
            <Plus className="h-4 w-4" strokeWidth={2} />
            เพิ่มคลิป
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-[28px] border border-white/70 bg-white/55 p-4 shadow-glass backdrop-blur-2xl">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" strokeWidth={1.75} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหารหัสคลิป สินค้า หรือแคปชั่น"
            className="w-full rounded-2xl border border-white/70 bg-white/70 py-2.5 pl-11 pr-4 text-sm outline-none placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent/10"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div>
            <span className={label}>สินค้า</span>
            <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
              <option value="">ทุกสินค้า</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <span className={label}>สถานะ</span>
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">ทุกสถานะ</option>
              {CLIP_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <span className={label}>ลงตั้งแต่วันที่</span>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-full rounded-2xl border border-white/70 bg-white/70 px-3 py-[11px] text-sm outline-none"
            />
          </div>
          <div>
            <span className={label}>ถึงวันที่</span>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-full rounded-2xl border border-white/70 bg-white/70 px-3 py-[11px] text-sm outline-none"
            />
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="w-44">
            <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="เรียงลำดับ">
              <option value="newest">เพิ่มล่าสุดก่อน</option>
              <option value="oldest">เพิ่มเก่าสุดก่อน</option>
              <option value="publish">ตามวันที่ลง</option>
            </Select>
          </div>
          <div className="flex items-center gap-3 text-sm text-muted">
            <span>
              {shown.length} / {clips.length} คลิป
            </span>
            {filtering && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setProductId("");
                  setStatus("");
                  setFrom("");
                  setTo("");
                }}
                className="inline-flex items-center gap-1 text-accent hover:underline"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} />
                ล้าง
              </button>
            )}
          </div>
        </div>
      </section>

      {shown.length === 0 ? (
        <EmptyState icon={Search} title="ไม่พบคลิปที่ตรงกับตัวกรอง" description="ลองเปลี่ยนสินค้า สถานะ หรือช่วงวันที่" />
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {shown.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => setSelectedId(c.id)}
                className="group block w-full overflow-hidden rounded-3xl border border-white/70 bg-white/55 text-left shadow-glass backdrop-blur-2xl transition hover:bg-white/80 active:scale-[0.99]"
              >
                <div className="relative">
                  <CoverImage coverId={c.cover_drive_id} alt={c.title} width={400} className="aspect-[9/16] w-full" />
                  <div className="absolute left-2.5 top-2.5">
                    <StatusBadge status={c.status} />
                  </div>
                </div>
                <div className="space-y-1 p-3">
                  <p className="truncate text-sm font-semibold">{c.title}</p>
                  {productName(c.product_id) && (
                    <p className="truncate text-xs text-accent">{productName(c.product_id)}</p>
                  )}
                  {c.caption && <p className="line-clamp-2 text-xs leading-relaxed text-muted">{c.caption}</p>}
                  <p className="pt-0.5 text-[11px] text-muted">
                    {c.publish_at ? `ลง ${formatDateTime(c.publish_at)}` : "ยังไม่กำหนดวันลง"}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-center text-xs text-muted">
        อยากดูคลิปแยกตามสินค้า ไปที่{" "}
        <Link href="/products" className="text-accent hover:underline">
          หน้าสินค้า
        </Link>
      </p>

      {selected && <ClipDetail clip={selected} onClose={() => setSelectedId(null)} onChanged={onChanged} />}
    </div>
  );
}