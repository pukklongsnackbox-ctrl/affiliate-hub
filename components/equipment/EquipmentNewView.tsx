"use client";

import { useRouter } from "next/navigation";
import EquipmentForm from "@/components/equipment/EquipmentForm";

// หน้าเพิ่มอุปกรณ์แบบเต็มหน้า: บันทึกเสร็จแล้วกลับไปหน้าอุปกรณ์
export default function EquipmentNewView() {
  const router = useRouter();
  return <EquipmentForm page onDone={() => router.push("/equipment")} onCancel={() => router.push("/equipment")} />;
}