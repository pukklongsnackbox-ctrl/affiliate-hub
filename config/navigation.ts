import {
  LayoutDashboard,
  CalendarClock,
  ShoppingBag,
  TrendingUp,
  Megaphone,
  Camera,
  Clapperboard,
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
  { label: "ลงงาน", href: "/posts", icon: CalendarClock },
  { label: "คอนเทนต์", href: "/studio", icon: Clapperboard },
  { label: "สินค้า", href: "/products", icon: ShoppingBag },
  { label: "ยอดขาย", href: "/sales", icon: TrendingUp },
  { label: "โฆษณา", href: "/ads", icon: Megaphone },
  { label: "อุปกรณ์", href: "/equipment", icon: Camera },
];