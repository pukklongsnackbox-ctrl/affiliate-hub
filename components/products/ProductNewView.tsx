"use client";

import { useRouter } from "next/navigation";
import ProductForm from "@/components/products/ProductForm";

// หน้าเพิ่มสินค้าแบบเต็มหน้า: บันทึกแล้วไปที่หน้าสินค้านั้นเพื่อเพิ่มฟุตเทจ/คลิปต่อได้ทันที
export default function ProductNewView() {
  const router = useRouter();
  return (
    <ProductForm
      page
      onDone={(id) => router.push(id ? `/products/view?id=${id}` : "/products")}
      onCancel={() => router.push("/products")}
    />
  );
}