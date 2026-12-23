import { ArrowLeft } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import Button from "@/components/ui/Button";
import ProductNewView from "@/components/products/ProductNewView";

export default function NewProductPage() {
  return (
    <AppShell
      title="เพิ่มสินค้ารีวิว"
      description="ใส่ชื่อ ลิงก์ และราคาที่ซื้อมารีวิว ที่เหลือไม่ใส่ก็ได้"
      action={
        <Button href="/products" variant="secondary">
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          กลับ
        </Button>
      }
    >
      <ProductNewView />
    </AppShell>
  );
}