import type { LucideIcon } from "lucide-react";

type Props = {
  label: string;
  value: string;
  icon: LucideIcon;
  hint?: string;
};

export default function StatCard({ label, value, icon: Icon, hint }: Props) {
  return (
    <div className="rounded-[28px] border border-line bg-surface p-5 shadow-glass">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted">{label}</span>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/70 text-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]">
          <Icon className="h-4 w-4" strokeWidth={1.75} />
        </span>
      </div>
      <div className="mt-3 text-2xl font-semibold tracking-tight">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}