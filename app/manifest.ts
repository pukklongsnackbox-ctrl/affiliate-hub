import type { MetadataRoute } from "next";

// ทำให้กด "เพิ่มลงหน้าจอโฮม" แล้วเปิดเป็นแอปเต็มจอ (ไม่มีแถบเบราว์เซอร์)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Affiliate Hub",
    short_name: "Affiliate Hub",
    description: "จัดการช่องแอฟฟิลิเอท คลิป สินค้า ยอดขาย",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f4f6ff",
    theme_color: "#f4f6ff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
