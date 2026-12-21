import { ArrowLeft } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import Button from "@/components/ui/Button";
import ProductView from "@/components/products/ProductView";

export default function ProductViewPage() {
  return (
    <AppShell
      title="สินค้า"
      action={
        <Button href="/products" variant="secondary">
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          กลับ
        </Button>
      }
    >
      <ProductView />
    </AppShell>
  );
}