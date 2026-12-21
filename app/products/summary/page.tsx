import { ArrowLeft } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import Button from "@/components/ui/Button";
import ProductSummary from "@/components/products/ProductSummary";

export default function ProductSummaryPage() {
  return (
    <AppShell
      title="สรุปกำไร/ขาดทุน"
      description="ดูว่าสินค้าไหนทำเงิน สินค้าไหนยังขาดทุน"
      action={
        <Button href="/products" variant="secondary">
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          กลับ
        </Button>
      }
    >
      <ProductSummary />
    </AppShell>
  );
}