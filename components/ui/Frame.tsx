"use client";

import type { ReactNode } from "react";
import Modal from "@/components/ui/Modal";

type Props = {
  page?: boolean; // true = แสดงเป็นการ์ดเต็มหน้า, false = หน้าต่างป๊อปอัป
  title: string;
  description?: string;
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
};

// ใช้ฟอร์มเดียวกันได้ทั้งแบบป๊อปอัปและแบบเต็มหน้า
export default function Frame({ page, title, description, wide, onClose, children }: Props) {
  if (page) {
    return (
      <section className="rounded-[28px] border border-white/70 bg-white/55 p-5 shadow-glass backdrop-blur-2xl md:p-6">
        {children}
      </section>
    );
  }
  return (
    <Modal title={title} description={description} wide={wide} onClose={onClose}>
      {children}
    </Modal>
  );
}