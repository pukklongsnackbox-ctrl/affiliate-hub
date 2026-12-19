"use client";

import { useState } from "react";
import { ChevronDown, GraduationCap } from "lucide-react";
import SectionCard from "@/components/ui/SectionCard";

const CARDS: { title: string; body: string }[] = [
  {
    title: "ยิงแอดคืออะไร",
    body: "คือการจ่ายเงินให้แพลตฟอร์ม (เช่น TikTok, Facebook) ช่วยเอาคลิปของเราไปโชว์ให้คนเห็นมากขึ้น ยิ่งมีคนเห็นมาก โอกาสมีคนกดซื้อก็มากขึ้น แต่เราต้องจ่ายค่าแอดก่อนเสมอ",
  },
  {
    title: "ตัวเลขที่ต้องดู 5 ตัว",
    body: "การมองเห็น = มีคนเห็นกี่ครั้ง · คลิก = มีคนกดกี่ครั้ง · CTR = กดกี่ % ของคนที่เห็น (ยิ่งสูงแปลว่าคลิป/ปกน่าสนใจ) · ค่าแอดต่อคลิก = จ่ายกี่บาทต่อการกด 1 ครั้ง · ออเดอร์ = มีคนซื้อกี่ชิ้น",
  },
  {
    title: "ROAS คืออะไร",
    body: "ROAS = ยอดขายที่ได้ ÷ ค่าแอด เช่น จ่าย 100 บาท ขายได้ 1,200 บาท ROAS = 12 แต่ยอดขายไม่ใช่กำไรของเรา เราได้แค่ค่าคอมมิชชั่น จึงต้องดูข้อถัดไป",
  },
  {
    title: "แบบไหนถึงเรียกว่าคุ้ม",
    body: "จุดคุ้มทุนของ ROAS = 100 ÷ % ค่าคอม เช่น ค่าคอม 8% ต้องได้ ROAS อย่างน้อย 12.5 ถึงจะเท่าทุน ถ้าต่ำกว่านี้คือขาดทุน ระบบจะคำนวณให้เองเมื่อคลิปผูกกับสินค้าแล้ว",
  },
  {
    title: "ควรยิงคลิปแบบไหน",
    body: "เลือกคลิปที่ลงแล้วมีคนซื้อเองโดยไม่ต้องยิงแอด (ดูอันดับในหน้านี้) เพราะแปลว่าคลิปและสินค้าน่าสนใจอยู่แล้ว การยิงแอดแค่ช่วยให้คนเห็นมากขึ้น",
  },
  {
    title: "เริ่มอย่างปลอดภัย",
    body: "เริ่มด้วยงบน้อย (เช่น 100–300 บาทต่อคลิป) ปล่อยวิ่ง 2–3 วัน แล้วมากรอกตัวเลขที่นี่ ถ้าคุ้มค่อยเพิ่มงบทีละนิด ถ้าขาดทุนให้หยุดและลองคลิปอื่น อย่าเพิ่งใส่งบเยอะตั้งแต่ครั้งแรก",
  },
];

export default function AdsGuide() {
  const [open, setOpen] = useState(false);

  return (
    <SectionCard className="!p-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 p-5 text-left md:p-6"
      >
        <span className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent">
            <GraduationCap className="h-5 w-5" strokeWidth={1.75} />
          </span>
          <span>
            <span className="block text-base font-semibold">
              มือใหม่ยิงแอด อ่านตรงนี้ก่อน
            </span>
            <span className="block text-sm text-muted">
              อธิบายเป็นภาษาง่ายๆ ว่าต้องดูอะไรและเมื่อไหร่ถึงคุ้ม
            </span>
          </span>
        </span>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-muted transition ${open ? "rotate-180" : ""}`}
          strokeWidth={1.75}
        />
      </button>

      {open && (
        <div className="grid gap-3 px-5 pb-5 md:grid-cols-2 md:px-6 md:pb-6">
          {CARDS.map((card, i) => (
            <div
              key={card.title}
              className="rounded-3xl border border-white/70 bg-white/50 p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]"
            >
              <p className="flex items-center gap-2 text-sm font-semibold">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-soft text-[11px] text-accent">
                  {i + 1}
                </span>
                {card.title}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted">{card.body}</p>
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  );
}