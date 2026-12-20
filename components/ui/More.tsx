import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

type Props = {
  title: string;
  hint?: string;
  defaultOpen?: boolean;
  children: ReactNode;
};

// ส่วนที่พับเก็บไว้ (ไม่บังคับกรอก) ทำให้ฟอร์มสั้นลง กดเพื่อขยายดู
export default function More({ title, hint, defaultOpen, children }: Props) {
  return (
    <details
      open={defaultOpen}
      className="group rounded-3xl border border-white/70 bg-white/40 px-5 py-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <span>
          {title}
          {hint && <span className="mt-0.5 block text-xs font-normal text-muted">{hint}</span>}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted transition group-open:rotate-180" strokeWidth={1.75} />
      </summary>
      <div className="mt-4 space-y-5">{children}</div>
    </details>
  );
}