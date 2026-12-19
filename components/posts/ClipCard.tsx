import { CalendarClock, FileVideo, Image as ImageIcon } from "lucide-react";
import CoverImage from "@/components/posts/CoverImage";
import StatusBadge from "@/components/posts/StatusBadge";
import type { Clip } from "@/lib/clips";
import { formatDateTime } from "@/lib/format";

type Props = {
  clip: Clip;
  onOpen: () => void;
};

// การ์ดคลิป แบ่งชัด 3 ส่วน: ปก / ชื่อ+คำบรรยาย+แคปชั่น / ข้อมูลท้ายการ์ด
export default function ClipCard({ clip, onOpen }: Props) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex h-full w-full flex-col overflow-hidden rounded-[28px] border border-line bg-surface text-left shadow-glass transition hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-lg"
    >
      <div className="relative">
        <CoverImage
          coverId={clip.cover_drive_id}
          alt={clip.title}
          className="aspect-[9/16] w-full"
        />
        <div className="absolute left-3 top-3">
          <StatusBadge status={clip.status} />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="truncate text-sm font-semibold">{clip.title}</p>
        {clip.description && (
          <p className="mt-0.5 line-clamp-1 text-xs text-muted">
            {clip.description}
          </p>
        )}

        {clip.caption && (
          <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-ink/80">
            {clip.caption}
          </p>
        )}
        {clip.hashtags && (
          <p className="mt-1.5 line-clamp-1 text-xs text-accent">
            {clip.hashtags}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3 text-[11px] text-muted">
          <span className="inline-flex min-w-0 items-center gap-1">
            <CalendarClock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span className="truncate">
              {clip.publish_at
                ? formatDateTime(clip.publish_at)
                : "ยังไม่กำหนดวันลง"}
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1.5">
            <FileVideo
              className={`h-3.5 w-3.5 ${clip.video_drive_url ? "text-accent" : "text-zinc-300"}`}
              strokeWidth={1.75}
              aria-label={clip.video_drive_url ? "มีไฟล์คลิป" : "ยังไม่มีไฟล์คลิป"}
            />
            <ImageIcon
              className={`h-3.5 w-3.5 ${clip.cover_drive_url ? "text-accent" : "text-zinc-300"}`}
              strokeWidth={1.75}
              aria-label={clip.cover_drive_url ? "มีปก" : "ยังไม่มีปก"}
            />
          </span>
        </div>
      </div>
    </button>
  );
}