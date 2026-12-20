"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { hasDraft } from "@/lib/draft";
import { Megaphone, Pencil, Plus, Rocket, Trash2 } from "lucide-react";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import SectionCard from "@/components/ui/SectionCard";
import { useConfirm } from "@/components/ui/useConfirm";
import AdForm from "@/components/ads/AdForm";
import AdsGuide from "@/components/ads/AdsGuide";
import { adMetrics, type Verdict } from "@/lib/adMetrics";
import { fetchAds, trashAd, type Ad } from "@/lib/ads";
import { fetchClips, type Clip } from "@/lib/clips";
import { formatBaht } from "@/lib/equipment";
import { formatDate } from "@/lib/format";
import { commissionByClip } from "@/lib/profit";
import { fetchProducts, type Product } from "@/lib/products";
import { fetchSales, type Sale } from "@/lib/sales";

const TONE: Record<Verdict["tone"], string> = {
  good: "bg-emerald-100/80 text-emerald-700",
  warn: "bg-amber-100/80 text-amber-700",
  bad: "bg-red-100/80 text-red-700",
  info: "bg-slate-100/80 text-slate-600",
};

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] text-muted">{label}</div>
      <div className="mt-0.5 text-sm font-medium">{value}</div>
    </div>
  );
}

const fmt = (n: number | null, suffix = "") => (n === null ? "-" : `${n}${suffix}`);

export default function AdsWorkspace() {
  const { confirm, dialog } = useConfirm();
  const [ads, setAds] = useState<Ad[]>([]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Ad | undefined>();

  // ถ้ามีข้อมูลที่กรอกค้างไว้ (เช่นสลับแอปแล้วหน้าถูกโหลดใหม่) ให้เปิดฟอร์มเดิมกลับมาเลย
  useEffect(() => {
    if (hasDraft("ad-new")) {
      setFormOpen(true);
    }
  }, []);
  const [preset, setPreset] = useState<string | undefined>();

  const load = useCallback(async () => {
    try {
      const [a, c, p, s] = await Promise.all([
        fetchAds(),
        fetchClips(),
        fetchProducts(),
        fetchSales(),
      ]);
      setAds(a);
      setClips(c);
      setProducts(p);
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
  }, [load]);

  const clipOf = (id: string | null) => clips.find((c) => c.id === id);

  // คลิปที่น่ายิงแอด: ลงแล้ว มียอดขายเอง และยังไม่เคยยิงแอด
  const suggestions = useMemo(() => {
    const adClipIds = new Set(ads.map((a) => a.clip_id));
    const byClip = commissionByClip(sales);
    return clips
      .filter((c) => c.status === "ลงแล้ว" && !adClipIds.has(c.id) && (byClip.get(c.id) ?? 0) > 0)
      .map((c) => ({ clip: c, commission: byClip.get(c.id) ?? 0 }))
      .sort((a, b) => b.commission - a.commission)
      .slice(0, 3);
  }, [clips, ads, sales]);

  const totalSpend = ads.reduce((s, a) => s + a.budget, 0);

  function openForm(ad?: Ad, clipId?: string) {
    setEditing(ad);
    setPreset(clipId);
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleTrash(ad: Ad) {
    const ok = await confirm({
      title: "ย้ายรายการแอดไปถังขยะ?",
      message: `แอดวันที่ ${formatDate(ad.start_date)} (งบ ${formatBaht(ad.budget)}) จะถูกซ่อนและไม่นับในค่าแอดรวม`,
      confirmLabel: "ย้ายไปถังขยะ",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await trashAd(ad.id);
      load();
    } catch {
      setError("ย้ายไปถังขยะไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
  }

  if (loading) return <p className="text-sm text-muted">กำลังโหลด...</p>;

  return (
    <div className="space-y-5">
      {error && <p className="text-sm text-red-600">{error}</p>}

      <AdsGuide />

      <div className="flex justify-end">
        <Button onClick={() => openForm()}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          บันทึกการยิงแอด
        </Button>
      </div>

      {formOpen && (
        <AdForm
          key={editing?.id ?? preset ?? "new"}
          ad={editing}
          clips={clips}
          presetClipId={preset}
          onCancel={() => setFormOpen(false)}
          onDone={() => {
            setFormOpen(false);
            load();
          }}
        />
      )}

      {suggestions.length > 0 && (
        <SectionCard
          title="คลิปที่น่าลองยิงแอด"
          description="ลงแล้วและมีคนซื้อเองอยู่แล้ว แต่ยังไม่เคยยิงแอด"
        >
          <ul className="space-y-2">
            {suggestions.map(({ clip, commission }) => (
              <li
                key={clip.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white/50 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{clip.title}</p>
                  <p className="truncate text-xs text-muted">
                    {clip.description || "ไม่มีคำบรรยาย"} · ค่าคอมที่ได้เอง{" "}
                    {formatBaht(commission)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openForm(undefined, clip.id)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-accent-soft px-3.5 py-1.5 text-xs font-medium text-accent transition hover:bg-accent/20"
                >
                  <Rocket className="h-3.5 w-3.5" strokeWidth={1.75} />
                  ยิงแอดคลิปนี้
                </button>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      {ads.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="ยังไม่มีการยิงแอด"
          description="เมื่อลองยิงแอดแล้ว มาบันทึกตัวเลขที่นี่ ระบบจะบอกว่าคุ้มหรือไม่"
        />
      ) : (
        <SectionCard
          title="ประวัติการยิงแอด"
          description={`ใช้ไปแล้วรวม ${formatBaht(totalSpend)} จาก ${ads.length} ครั้ง`}
        >
          <ul className="space-y-3">
            {ads.map((ad) => {
              const clip = clipOf(ad.clip_id);
              const product = products.find((p) => p.id === clip?.product_id);
              const m = adMetrics(ad, clip, product);
              return (
                <li
                  key={ad.id}
                  className="rounded-3xl border border-white/70 bg-white/50 p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {clip?.title ?? "คลิป (ถูกลบแล้ว)"}
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {ad.platform} · เริ่ม {formatDate(ad.start_date)} · งบ{" "}
                        {formatBaht(ad.budget)}
                        {product ? ` · ${product.name}` : ""}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${TONE[m.verdict.tone]}`}
                    >
                      {m.verdict.label}
                    </span>
                  </div>

                  <p className="mt-3 text-sm text-muted">{m.verdict.advice}</p>

                  <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-3 sm:grid-cols-6">
                    <Metric label="เห็น" value={ad.impressions.toLocaleString("th-TH")} />
                    <Metric label="คลิก" value={ad.clicks.toLocaleString("th-TH")} />
                    <Metric label="CTR" value={fmt(m.ctr, "%")} />
                    <Metric label="ต่อคลิก" value={m.cpc === null ? "-" : formatBaht(m.cpc)} />
                    <Metric label="ออเดอร์" value={`${ad.orders}`} />
                    <Metric label="ROAS" value={fmt(m.roas)} />
                  </div>

                  {m.breakEvenRoas !== null && (
                    <div className="mt-3 rounded-2xl bg-white/60 px-4 py-3 text-xs text-muted">
                      ค่าคอม {m.commissionRate}% → ต้องได้ ROAS อย่างน้อย{" "}
                      <b className="text-ink">{m.breakEvenRoas}</b> ถึงจะเท่าทุน
                      {m.net !== null && (
                        <>
                          {" "}
                          · ตอนนี้{" "}
                          <b className={m.net >= 0 ? "text-emerald-600" : "text-red-600"}>
                            {m.net >= 0 ? "กำไร " : "ขาดทุน "}
                            {formatBaht(Math.abs(m.net))}
                          </b>{" "}
                          (ค่าคอมโดยประมาณ − ค่าแอด)
                        </>
                      )}
                    </div>
                  )}

                  {ad.note && <p className="mt-3 text-xs text-muted">หมายเหตุ: {ad.note}</p>}

                  <div className="mt-3 flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => openForm(ad)}
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted transition hover:bg-white hover:text-ink"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                      แก้ไข
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTrash(ad)}
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted transition hover:bg-red-50 hover:text-red-600"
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
      )}
      {dialog}
    </div>
  );
}