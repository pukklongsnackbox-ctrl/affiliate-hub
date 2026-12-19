"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, List, Video } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";
import ClipCalendar from "@/components/posts/ClipCalendar";
import ClipDetail from "@/components/posts/ClipDetail";
import MonthStats from "@/components/posts/MonthStats";
import { fetchClips, type Clip } from "@/lib/clips";

// หน้าลงงาน: สรุปรายเดือน + ปฏิทิน อยู่ด้วยกัน (คลิปทั้งหมดแยกไปอีกหน้า)
export default function PostsWorkspace() {
  const [clips, setClips] = useState<Clip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [month, setMonth] = useState("");

  const load = useCallback(async () => {
    try {
      setClips(await fetchClips());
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
    // อัปโหลดเบื้องหลังเสร็จ -> รีเฟรชปก/คลิป
    const onChanged = () => load();
    window.addEventListener("uploads-changed", onChanged);
    return () => window.removeEventListener("uploads-changed", onChanged);
  }, [load]);

  const selected = clips.find((c) => c.id === selectedId);

  if (loading) return <p className="text-sm text-muted">กำลังโหลด...</p>;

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
    <div className="space-y-5">
      {notice && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          {notice}
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <MonthStats clips={clips} month={month} onMonthChange={setMonth} />
        <ClipCalendar clips={clips} onOpen={setSelectedId} />
      </div>

      <Link
        href="/posts/all"
        className="flex items-center gap-3 rounded-[28px] border border-white/70 bg-white/55 px-5 py-4 shadow-glass backdrop-blur-2xl transition hover:bg-white/80"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent">
          <List className="h-5 w-5" strokeWidth={1.75} />
        </span>
        <span className="flex-1">
          <span className="block text-sm font-semibold">คลิปทั้งหมด</span>
          <span className="block text-xs text-muted">{clips.length} คลิป · ค้นหา กรอง เรียงลำดับ</span>
        </span>
        <ChevronRight className="h-5 w-5 text-muted" strokeWidth={1.75} />
      </Link>

      {selected && <ClipDetail clip={selected} onClose={() => setSelectedId(null)} onChanged={load} />}
    </div>
  );
}