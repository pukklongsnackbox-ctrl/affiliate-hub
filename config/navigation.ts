import {
  LayoutDashboard,
  ShoppingBag,
  CalendarDays,
  TrendingUp,
  Megaphone,
  Camera,
  type LucideIcon,
} from "lucide-react";

export const APP_NAME = "Affiliate Hub";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

export const NAV_ITEMS: NavItem[] = [
  { label: "ภาพรวม", href: "/dashboard", icon: LayoutDashboard },
  { label: "คอนเทนต์", href: "/studio", icon: CalendarDays },
  { label: "สินค้า", href: "/products", icon: ShoppingBag },
  { label: "อุปกรณ์", href: "/equipment", icon: Camera },
  { label: "โฆษณา", href: "/ads", icon: Megaphone },
  { label: "ยอดขาย", href: "/sales", icon: TrendingUp },
];