import { redirect } from "next/navigation";

// หน้าลงงานเดิมถูกรวมไว้ในหน้าสินค้าแล้ว
export default function PostsRedirect() {
  redirect("/products");
}