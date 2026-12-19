import { CalendarClock, ChevronRight } from "lucide-react";
import CoverImage from "@/components/posts/CoverImage";
import StatusBadge from "@/components/posts/StatusBadge";
import type { Clip } from "@/lib/clips";
import { formatBaht } from "@/lib/equipment";
import { formatDateTime } from "@/lib/format";

type Props = {
  clip: Clip;
  orders: number;
  commission: number;
  onOpen: () => void;
};

// แถวคลิปแบบรายการ (ปก + ชื่อ + วันที่ลง + สถานะ + ยอดที่ทำได้)
export default function ClipRow({ clip, orders, commission, onOpen }: Props) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-white/50 active:bg-white/70"
    >
      <CoverImage
        coverId={clip.cover_drive_id}
        alt={clip.title}
        width={200}
        className="h-[72px] w-[54px] shrink-0 rounded-2xl"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{clip.title}</span>
        {clip.description && (
          <span className="block truncate text-xs text-muted">{clip.description}</span>
        )}
        <span className="mt-1 flex items-center gap-1.5 text-xs text-muted">
          <CalendarClock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span className="truncate">
            {clip.publish_at ? formatDateTime(clip.publish_at) : "ยังไม่กำหนดวันลง"}
            {clip.platforms.length > 0 ? ` · ${clip.platforms.join(", ")}` : ""}
          </span>
        </span>
        <span className="mt-1.5 inline-block">
          <StatusBadge status={clip.status} />
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-sm font-semibold">{formatBaht(commission)}</span>
        <span className="block text-[11px] text-muted">ขาย {orders}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
    </button>
  );
}