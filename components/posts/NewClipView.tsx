"use client";

import { useRouter } from "next/navigation";
import ClipForm from "@/components/posts/ClipForm";

// หน้าเพิ่มคลิป: บันทึกเสร็จแล้วกลับไปหน้าสินค้า
export default function NewClipView() {
  const router = useRouter();

  // ถ้าเปิดมาจากสินค้า (?product=ID) กลับไปเปิดสินค้านั้นต่อ
  function backUrl() {
    try {
      const p = new URLSearchParams(window.location.search).get("product");
      if (p) return `/products/view?id=${encodeURIComponent(p)}`;
    } catch {
      // ใช้หน้าสินค้าปกติ
    }
    return "/products";
  }

  return (
    <ClipForm
      onDone={(notice) => {
        try {
          if (notice) sessionStorage.setItem("clip-notice", notice);
        } catch {
          // ไม่เป็นไร ถ้าเก็บไม่ได้แค่ไม่แสดงข้อความแจ้ง
        }
        router.push(backUrl());
      }}
      onCancel={() => router.push(backUrl())}
    />
  );
}