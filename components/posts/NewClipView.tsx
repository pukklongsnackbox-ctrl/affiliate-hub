"use client";

import { useRouter } from "next/navigation";
import ClipForm from "@/components/posts/ClipForm";

// หน้าเพิ่มคลิป: บันทึกเสร็จแล้วกลับไปหน้าการ์ดคลิป
export default function NewClipView() {
  const router = useRouter();

  return (
    <ClipForm
      onDone={(notice) => {
        try {
          if (notice) sessionStorage.setItem("clip-notice", notice);
        } catch {
          // ไม่เป็นไร ถ้าเก็บไม่ได้แค่ไม่แสดงข้อความแจ้ง
        }
        router.push("/posts");
      }}
      onCancel={() => router.push("/posts")}
    />
  );
}