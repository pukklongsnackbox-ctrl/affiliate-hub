"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Layers, LogOut, Settings } from "lucide-react";
import type { ReactNode } from "react";
import AuthGuard from "@/components/AuthGuard";
import { supabase } from "@/lib/supabase";
import UploadDock from "@/components/layout/UploadDock";
import { APP_NAME, NAV_ITEMS } from "@/config/navigation";

type Props = {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
};

const glassBar =
  "border border-white/60 bg-white/40 shadow-glass backdrop-blur-2xl backdrop-saturate-150";

export default function AppShell({
  title,
  description,
  action,
  children,
}: Props) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  const settingsActive = pathname.startsWith("/settings");

  return (
    <AuthGuard>
      <div className="min-h-screen">
        {/* เมนูข้าง (คอมพิวเตอร์ / iPad) */}
        <aside
          className={`fixed inset-y-3 left-3 hidden w-60 flex-col rounded-[32px] px-4 py-6 md:flex ${glassBar}`}
        >
          <div className="flex items-center gap-3 px-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-b from-[#7d96ff] to-accent text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.5),0_10px_22px_-8px_rgb(74_108_240/0.8)]">
              <Layers className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <span className="text-base font-semibold tracking-tight">
              {APP_NAME}
            </span>
          </div>

          <nav className="mt-8 flex flex-1 flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-full px-4 py-3 text-sm transition ${
                    active
                      ? "bg-white/85 font-medium text-accent shadow-[0_6px_18px_-8px_rgb(60_70_150/0.45)]"
                      : "text-muted hover:bg-white/50 hover:text-ink"
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="space-y-1 border-t border-line pt-3">
            <Link
              href="/settings"
              className={`flex items-center gap-3 rounded-full px-4 py-3 text-sm transition ${
                settingsActive
                  ? "bg-white/85 font-medium text-accent shadow-[0_6px_18px_-8px_rgb(60_70_150/0.45)]"
                  : "text-muted hover:bg-white/50 hover:text-ink"
              }`}
            >
              <Settings className="h-4 w-4" strokeWidth={1.75} />
              ตั้งค่า
            </Link>
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-full px-4 py-3 text-sm text-muted transition hover:bg-white/50 hover:text-ink"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.75} />
              ออกจากระบบ
            </button>
          </div>
        </aside>

        {/* เนื้อหา */}
        <div className="md:pl-[17rem]">
          <main className="mx-auto max-w-5xl px-5 pb-32 pt-8 md:px-10 md:pb-12 md:pt-12">
            <header className="mb-8 flex items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
                  {title}
                </h1>
                {description && (
                  <p className="mt-1.5 text-sm text-muted">{description}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {action}
                <Link
                  href="/settings"
                  aria-label="ตั้งค่า"
                  className={`rounded-full p-2.5 text-muted transition hover:text-ink md:hidden ${glassBar}`}
                >
                  <Settings className="h-4 w-4" strokeWidth={1.75} />
                </Link>
                <button
                  onClick={handleLogout}
                  aria-label="ออกจากระบบ"
                  className={`rounded-full p-2.5 text-muted transition hover:text-ink md:hidden ${glassBar}`}
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
            </header>

            {children}
          </main>
        </div>

        {/* แถบเมนูล่างแบบ iOS (มือถือ) */}
        <nav
          className={`fixed inset-x-3 bottom-3 z-10 flex justify-around rounded-full px-2 pb-[env(safe-area-inset-bottom)] md:hidden ${glassBar}`}
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] ${
                  active ? "font-medium text-accent" : "text-muted"
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={1.75} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <UploadDock />
      </div>
    </AuthGuard>
  );
}