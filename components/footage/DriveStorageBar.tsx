"use client";

import { useEffect, useState } from "react";
import { HardDrive } from "lucide-react";
import { fetchDriveStorage, type DriveStorage } from "@/lib/footageUpload";

const GB = 1024 ** 3;

// แถบพื้นที่ Google Drive (เตือนเมื่อเกือบเต็ม)
export default function DriveStorageBar() {
  const [s, setS] = useState<DriveStorage | null>(null);
  useEffect(() => {
    fetchDriveStorage().then(setS).catch(() => setS(null));
  }, []);
  if (!s?.ok) return null;
  const pct = s.limit > 0 ? Math.min(100, (s.usage / s.limit) * 100) : 0;
  const near = pct >= 85;
  return (
    <div className="rounded-[28px] border border-white/70 bg-white/50 p-4 shadow-glass backdrop-blur-2xl">
      <div className="flex items-center gap-3">
        <HardDrive className="h-4 w-4 text-accent" strokeWidth={1.75} />
        <p className="text-sm">
          พื้นที่ Google Drive ใช้ไป {(s.usage / GB).toFixed(1)}
          {s.limit > 0 ? ` จาก ${(s.limit / GB).toFixed(0)}` : ""} GB
        </p>
      </div>
      {s.limit > 0 && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/80">
          <div className={`h-full rounded-full ${near ? "bg-red-500" : "bg-accent"}`} style={{ width: `${pct}%` }} />
        </div>
      )}
      {near && <p className="mt-2 text-xs text-red-600">พื้นที่ใกล้เต็ม ควรลบไฟล์ที่ไม่ใช้ก่อนอัปโหลดต่อ</p>}
    </div>
  );
}