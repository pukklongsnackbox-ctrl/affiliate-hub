import AppShell from "@/components/layout/AppShell";
import ProductsWorkspace from "@/components/products/ProductsWorkspace";

export default function ProductsPage() {
  return (
    <AppShell
      title="สินค้า"
      description="สินค้าที่รีวิว ค่าคอม และกำไร/ขาดทุนของแต่ละชิ้น"
    >
      <ProductsWorkspace />
    </AppShell>
  );
}