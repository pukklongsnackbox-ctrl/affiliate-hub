"use client";

import { useEffect, useMemo, useState } from "react";
import SectionCard from "@/components/ui/SectionCard";
import DriveStorageBar from "@/components/footage/DriveStorageBar";
import ProductThumb from "@/components/products/ProductThumb";
import { fetchAds, type Ad } from "@/lib/ads";
import { fetchClips, type Clip } from "@/lib/clips";
import { formatBaht } from "@/lib/equipment";
import { productStat } from "@/lib/profit";
import { fetchProducts, type Product } from "@/lib/products";
import { fetchSales, type Sale } from "@/lib/sales";

// หน้ารายละเอียดสรุปสินค้า: กำไรรวม + กำไรแต่ละสินค้า + พื้นที่ Drive
export default function ProductSummary() {
  const [products, setProducts] = useState<Product[]>([]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [ads, setAds] = useState<Ad[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([fetchProducts(), fetchClips(), fetchSales(), fetchAds()])
      .then(([p, c, s, a]) => {
        setProducts(p);
        setClips(c);
        setSales(s);
        setAds(a);
      })
      .catch(() => setError("โหลดข้อมูลไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง"))
      .finally(() => setLoading(false));
  }, []);

  const rows = useMemo(
    () =>
      products
        .map((product) => ({ product, stat: productStat(product, clips, sales, ads) }))
        .sort((a, b) => b.stat.profit - a.stat.profit),
    [products, clips, sales, ads]
  );

  const totals = useMemo(() => {
    const commission = rows.reduce((s, r) => s + r.stat.commission, 0);
    const cost = rows.reduce((s, r) => s + r.stat.sampleCost + r.stat.adCost, 0);
    return { commission, cost, profit: commission - cost };
  }, [rows]);

  const platforms = useMemo(() => {
    const map = new Map<string, { count: number; commission: number }>();
    for (const r of rows) {
      const k = r.product.platform ?? "ไม่ระบุ";
      const cur = map.get(k) ?? { count: 0, commission: 0 };
      cur.count += 1;
      cur.commission += r.stat.commission;
      map.set(k, cur);
    }
    return Array.from(map.entries()).map(([name, v]) => ({ name, ...v }));
  }, [rows]);

  if (loading) return <p className="text-sm text-muted">กำลังโหลด...</p>;

  const max = Math.max(1, ...rows.map((r) => Math.abs(r.stat.profit)));

  return (
    <div className="space-y-5">
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="rounded-[32px] border border-white/70 bg-white/55 p-6 shadow-glass backdrop-blur-2xl">
        <p className="text-sm text-muted">{totals.profit >= 0 ? "กำไรรวมจากสินค้าทั้งหมด" : "ขาดทุนรวมจากสินค้าทั้งหมด"}</p>
        <p className={`mt-1 text-4xl font-semibold tracking-tight ${totals.profit >= 0 ? "text-emerald-600" : "text-red-600"}`}>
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
        {rows.length === 0 ? (
          <p className="text-sm text-muted">ยังไม่มีสินค้า</p>
        ) : (
          <ul className="space-y-3">
            {rows.map(({ product, stat }) => {
              const width = Math.max(3, (Math.abs(stat.profit) / max) * 100);
              return (
                <li key={product.id} className="flex items-center gap-3">
                  <ProductThumb src={product.image_url} alt={product.name} className="h-11 w-11 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-medium">{product.name}</span>
                      <span className={`shrink-0 text-sm font-semibold ${stat.profit >= 0 ? "text-emerald-600" : "text-red-600"}`}>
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
        )}
      </SectionCard>

      {platforms.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {platforms.map((g) => (
            <span
              key={g.name}
              className="rounded-full border border-white/70 bg-white/55 px-3.5 py-1.5 text-xs text-muted shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]"
            >
              {g.name} · {g.count} ชิ้น · ค่าคอม {formatBaht(g.commission)}
            </span>
          ))}
        </div>
      )}

      <DriveStorageBar />
    </div>
  );
}