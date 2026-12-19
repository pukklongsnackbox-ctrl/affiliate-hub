"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Video } from "lucide-react";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import ClipDetail from "@/components/posts/ClipDetail";
import ClipFilters from "@/components/posts/ClipFilters";
import ClipRow from "@/components/posts/ClipRow";
import { fetchClips, type Clip } from "@/lib/clips";
import {
  DEFAULT_FILTERS,
  applyFilters,
  availableMonths,
  type FilterState,
} from "@/lib/clipFilters";
import { fetchSales, type Sale } from "@/lib/sales";

// หน้า คลิปทั้งหมด: ค้นหา กรอง และดูรายการคลิป
export default function AllClipsWorkspace() {
  const [clips, setClips] = useState<Clip[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);

  const load = useCallback(async () => {
    try {
      const [c, s] = await Promise.all([fetchClips(), fetchSales().catch(() => [])]);
      setClips(c);
      setSales(s);
      setError("");
    } catch {
      setError("โหลดข้อมูลไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    try {
      const saved = sessionStorage.getItem("clip-notice");
      if (saved) {
        setNotice(saved);
        sessionStorage.removeItem("clip-notice");
      }
    } catch {
      // ไม่มีข้อความแจ้งก็ไม่เป็นไร
    }
    const onChanged = () => load();
    window.addEventListener("uploads-changed", onChanged);
    return () => window.removeEventListener("uploads-changed", onChanged);
  }, [load]);

  const closeDetail = useCallback(() => setSelectedId(null), []);
  const selected = clips.find((c) => c.id === selectedId);
  const filtered = useMemo(() => applyFilters(clips, filters), [clips, filters]);
  const months = useMemo(() => availableMonths(clips), [clips]);

  const perClip = useMemo(() => {
    const map = new Map<string, { orders: number; commission: number }>();
    for (const s of sales) {
      if (!s.clip_id) continue;
      const cur = map.get(s.clip_id) ?? { orders: 0, commission: 0 };
      cur.orders += s.orders;
      cur.commission += s.commission_amount;
      map.set(s.clip_id, cur);
    }
    return map;
  }, [sales]);

  if (loading) {
    return <p className="text-sm text-muted">กำลังโหลด...</p>;
  }

  if (clips.length === 0) {
    return (
      <>
        {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
        <EmptyState
          icon={Video}
          title="ยังไม่มีคลิป"
          description="กดปุ่ม เพิ่มคลิป มุมขวาบน เพื่อบันทึกคลิปแรกของคุณ"
        />
      </>
    );
  }

  return (
    <div className="space-y-6">
      {notice && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          {notice}
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-semibold">คลิปทั้งหมด</h2>
          <span className="text-sm text-muted">
            แสดง {filtered.length} จาก {clips.length} คลิป
          </span>
        </div>

        <ClipFilters filters={filters} onChange={setFilters} months={months} />

        {filtered.length === 0 ? (
          <EmptyState
            icon={Search}
            title="ไม่พบคลิปที่ตรงกับตัวกรอง"
            description="ลองเปลี่ยนคำค้นหา หรือเลือกเดือนอื่น"
            action={
              <Button
                variant="secondary"
                onClick={() => setFilters({ ...DEFAULT_FILTERS, sort: filters.sort })}
              >
                ล้างตัวกรองทั้งหมด
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-white/60 overflow-hidden rounded-[28px] border border-white/70 bg-white/45 shadow-glass backdrop-blur-2xl">
            {filtered.map((c) => {
              const s = perClip.get(c.id);
              return (
                <li key={c.id}>
                  <ClipRow
                    clip={c}
                    orders={s?.orders ?? 0}
                    commission={s?.commission ?? 0}
                    onOpen={() => setSelectedId(c.id)}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {selected && <ClipDetail clip={selected} onClose={closeDetail} onChanged={load} />}
    </div>
  );
}