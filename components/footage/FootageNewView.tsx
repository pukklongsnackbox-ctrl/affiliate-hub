"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import FootageUploadModal from "@/components/footage/FootageUploadModal";
import { fetchProducts, type Product } from "@/lib/products";

// หน้าเพิ่มฟุตเทจแบบเต็มหน้า: เริ่มอัปโหลดแล้วกลับไปหน้าสินค้า อัปโหลดต่อเบื้องหลัง
export default function FootageNewView() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [preset, setPreset] = useState<string | undefined>();

  const load = useCallback(async () => {
    setProducts(await fetchProducts());
  }, []);

  useEffect(() => {
    try {
      const p = new URLSearchParams(window.location.search).get("product");
      if (p) setPreset(p);
    } catch {
      // อ่านลิงก์ไม่ได้ก็ข้าม
    }
    load().catch(() => setProducts([]));
  }, [load]);

  function back(productId?: string) {
    router.push(productId ? `/products/view?id=${encodeURIComponent(productId)}` : "/products");
  }

  if (!products) return <p className="text-sm text-muted">กำลังโหลด...</p>;

  return (
    <FootageUploadModal
      page
      products={products}
      presetProductId={preset}
      reloadProducts={load}
      onCancel={() => back(preset)}
      onQueued={(message, productId) => {
        try {
          sessionStorage.setItem("clip-notice", message);
        } catch {
          // ไม่เป็นไร
        }
        back(productId ?? preset);
      }}
    />
  );
}