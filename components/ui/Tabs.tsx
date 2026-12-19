"use client";

import type { ReactNode } from "react";

export type TabItem<T extends string> = {
  value: T;
  label: string;
  icon?: ReactNode;
};

type Props<T extends string> = {
  tabs: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
};

// แท็บแบบ segmented control ของ iOS (แคปซูลกระจก ตัวที่เลือกเป็นแผ่นขาวลอย)
export default function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: Props<T>) {
  return (
    <div
      role="tablist"
      className="inline-flex w-full gap-1 overflow-x-auto rounded-full border border-white/60 bg-white/35 p-1 shadow-glass backdrop-blur-2xl sm:w-auto"
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(tab.value)}
            className={`inline-flex flex-1 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 py-2.5 text-sm transition sm:flex-none ${
              active
                ? "bg-white font-medium text-accent shadow-[0_4px_14px_-4px_rgb(60_70_150/0.35)]"
                : "text-muted hover:text-ink"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}