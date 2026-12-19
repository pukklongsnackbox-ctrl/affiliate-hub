"use client";

import Modal from "@/components/ui/Modal";
import CoverImage from "@/components/posts/CoverImage";
import StatusBadge from "@/components/posts/StatusBadge";
import type { Clip } from "@/lib/clips";
import { formatDateTime } from "@/lib/format";

type Props = {
  dateLabel: string;
  clips: Clip[];
  onClose: () => void;
  onOpenClip: (id: string) => void;
};

// ป๊อปอัพใหญ่ของวันที่เลือกในปฏิทิน: เห็นพรีวิวคลิปที่ต้องลงและที่ลงแล้ว
export default function DayModal({ dateLabel, clips, onClose, onOpenClip }: Props) {
  const toPost = clips.filter((c) => c.status !== "ลงแล้ว");
  const posted = clips.filter((c) => c.status === "ลงแล้ว");

  const group = (title: string, list: Clip[]) =>
    list.length === 0 ? null : (
      <section>
        <h3 className="mb-3 text-sm font-semibold text-muted">
          {title} ({list.length})
        </h3>
        <ul className="grid gap-4 sm:grid-cols-2">
          {list.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onOpenClip(c.id)}
                className="flex w-full gap-4 rounded-3xl border border-white/70 bg-white/55 p-3 text-left shadow-[inset_0_1px_0_rgb(255_255_255/0.9)] transition hover:bg-white/80"
              >
                <CoverImage
                  coverId={c.cover_drive_id}
                  alt={c.title}
                  width={400}
                  className="aspect-[9/16] w-24 shrink-0 rounded-2xl"
                />
                <span className="min-w-0 flex-1 py-1">
                  <span className="block truncate text-sm font-semibold">{c.title}</span>
                  {c.description && (
                    <span className="block truncate text-xs text-muted">{c.description}</span>
                  )}
                  <span className="mt-2 inline-block">
                    <StatusBadge status={c.status} />
                  </span>
                  <span className="mt-2 block text-xs text-muted">
                    {c.publish_at ? formatDateTime(c.publish_at) : "ยังไม่กำหนดเวลาลง"}
                  </span>
                  {c.platforms.length > 0 && (
                    <span className="mt-1 block text-xs text-muted">{c.platforms.join(", ")}</span>
                  )}
                  {c.caption && (
                    <span className="mt-2 line-clamp-3 block text-xs leading-relaxed">{c.caption}</span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <Modal title={dateLabel} description={`${clips.length} คลิป`} onClose={onClose} wide>
      {clips.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">ไม่มีคลิปในวันนี้</p>
      ) : (
        <div className="space-y-6">
          {group("ต้องลง / ยังไม่ลง", toPost)}
          {group("ลงแล้ว", posted)}
        </div>
      )}
    </Modal>
  );
}