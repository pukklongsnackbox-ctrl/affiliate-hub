"use client";

import { useState } from "react";
import { CheckCircle2, TriangleAlert } from "lucide-react";
import SectionCard from "@/components/ui/SectionCard";
import Textarea from "@/components/ui/Textarea";
import { BANNED_WORDS, findBannedWords } from "@/lib/bannedWords";

export default function WordCheckTab() {
  const [text, setText] = useState("");
  const hits = findBannedWords(text);

  return (
    <div className="space-y-5">
      <SectionCard title="ตรวจคำเสี่ยง" description="วางแคปชั่น สคริปต์ หรือบทพูด ระบบเช็กคำที่เสี่ยงโดนแพลตฟอร์มจำกัดการเข้าถึง">
        <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="วางข้อความที่นี่..." />
        <div className="mt-4">
          {text.trim() === "" ? (
            <p className="text-sm text-muted">รอข้อความ...</p>
          ) : hits.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-emerald-700">
              <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
              ไม่พบคำเสี่ยงในรายการที่ตรวจ
            </p>
          ) : (
            <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <div>
                <p className="font-medium">พบ {hits.length} คำที่ควรแก้</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {hits.map((h) => (
                    <span key={h} className="rounded-full bg-white/80 px-3 py-1 text-xs font-medium">
                      {h}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </SectionCard>
      <SectionCard title="คำที่ระบบตรวจอยู่" description="เพิ่ม/ลบคำได้ที่ไฟล์ lib/bannedWords.ts กฎแพลตฟอร์มเปลี่ยนได้ ควรเช็กกฎล่าสุดเป็นระยะ">
        <div className="flex flex-wrap gap-2">
          {BANNED_WORDS.map((w) => (
            <span key={w} className="rounded-full border border-white/70 bg-white/55 px-3 py-1 text-xs text-muted">
              {w}
            </span>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}