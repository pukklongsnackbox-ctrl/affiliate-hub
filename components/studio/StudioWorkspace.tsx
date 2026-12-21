"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Clapperboard, LayoutGrid, Lightbulb, ShieldAlert } from "lucide-react";
import Tabs from "@/components/ui/Tabs";
import IdeasTab from "@/components/studio/IdeasTab";
import ShotsTab from "@/components/studio/ShotsTab";
import CalendarTab from "@/components/studio/CalendarTab";
import LibraryTab from "@/components/studio/LibraryTab";
import WordCheckTab from "@/components/studio/WordCheckTab";
import { fetchClips, type Clip } from "@/lib/clips";
import { fetchProducts, type Product } from "@/lib/products";
import { fetchShots, type Shot } from "@/lib/shots";
import { fetchTodos, type Todo } from "@/lib/todos";

type TabKey = "calendar" | "library" | "ideas" | "shots" | "words";

// หน้าคอนเทนต์: วางแผนโพสต์วันนี้ ไอเดีย/สคริปต์ ช็อตถ่ายทำ และตรวจคำเสี่ยง
export default function StudioWorkspace() {
  const [tab, setTab] = useState<TabKey>("calendar");
  const [todos, setTodos] = useState<Todo[]>([]);
  const [initialDay, setInitialDay] = useState<string | null>(null);
  const [initialClip, setInitialClip] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [clips, setClips] = useState<Clip[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [shots, setShots] = useState<Shot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [c, p] = await Promise.all([fetchClips(), fetchProducts()]);
      setClips(c);
      setProducts(p);
      setError("");
    } catch {
      setError("โหลดข้อมูลไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง");
    }
    try {
      setTodos(await fetchTodos());
    } catch {
      setTodos([]); // ยังไม่ได้รัน SQL ตาราง todos
    }
    try {
      setShots(await fetchShots());
    } catch {
      setShots([]);
      setError((e) => e || "โหลดช็อตไม่สำเร็จ (ตรวจว่ารัน SQL ของสเต็ป 19 แล้ว)");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // เปิดจากการแจ้งเตือน: ?day=YYYY-MM-DD หรือ ?clip=ID หรือ ?tab=library
    try {
      const q = new URLSearchParams(window.location.search);
      const day = q.get("day");
      const clip = q.get("clip");
      const t = q.get("tab");
      if (day) setInitialDay(day);
      if (clip) setInitialClip(clip);
      if (t === "library" || t === "ideas" || t === "shots" || t === "words") setTab(t);
    } catch {
      // ไม่เป็นไร
    }
    setReady(true);
    load();
    const onChanged = () => load();
    window.addEventListener("uploads-changed", onChanged);
    return () => window.removeEventListener("uploads-changed", onChanged);
  }, [load]);

  if (loading || !ready) return <p className="text-sm text-muted">กำลังโหลด...</p>;

  return (
    <div className="space-y-5">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Tabs
        tabs={[
          { value: "calendar", label: "ปฏิทิน", icon: <CalendarDays className="h-4 w-4" strokeWidth={1.75} /> },
          { value: "library", label: "คลังคลิป", icon: <LayoutGrid className="h-4 w-4" strokeWidth={1.75} /> },
          { value: "ideas", label: "ไอเดีย/สคริปต์", icon: <Lightbulb className="h-4 w-4" strokeWidth={1.75} /> },
          { value: "shots", label: "ช็อตถ่ายทำ", icon: <Clapperboard className="h-4 w-4" strokeWidth={1.75} /> },
          { value: "words", label: "ตรวจคำเสี่ยง", icon: <ShieldAlert className="h-4 w-4" strokeWidth={1.75} /> },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "calendar" && (
        <CalendarTab
          clips={clips}
          products={products}
          todos={todos}
          initialDay={initialDay}
          initialClipId={initialClip}
          onChanged={load}
        />
      )}
      {tab === "library" && <LibraryTab clips={clips} products={products} onChanged={load} />}
      {tab === "ideas" && <IdeasTab clips={clips} products={products} onChanged={load} />}
      {tab === "shots" && <ShotsTab shots={shots} clips={clips} onChanged={load} />}
      {tab === "words" && <WordCheckTab />}
    </div>
  );
}