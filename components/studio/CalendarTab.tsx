"use client";

import { useMemo, useState } from "react";
import { CalendarClock, ChevronRight } from "lucide-react";
import ClipCalendar from "@/components/posts/ClipCalendar";
import ClipDetail from "@/components/posts/ClipDetail";
import CoverImage from "@/components/posts/CoverImage";
import StatusBadge from "@/components/posts/StatusBadge";
import { formatDateTime } from "@/lib/format";
import type { Clip } from "@/lib/clips";
import type { Product } from "@/lib/products";
import type { Todo } from "@/lib/todos";

type Props = {
  clips: Clip[];
  products: Product[];
  todos: Todo[];
  initialDay?: string | null;
  initialClipId?: string | null;
  onChanged: () => void;
};

// แท็บปฏิทิน: กดวันเพื่อจด To do และดูคลิปที่ตั้งลง
export default function CalendarTab({ clips, products, todos, initialDay, initialClipId, onChanged }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(initialClipId ?? null);

  const productName = (id: string | null) => products.find((p) => p.id === id)?.name;

  const scheduled = useMemo(
    () =>
      clips
        .filter((c) => c.publish_at && c.status !== "ลงแล้ว")
        .sort((a, b) => new Date(a.publish_at as string).getTime() - new Date(b.publish_at as string).getTime())
        .slice(0, 5),
    [clips]
  );

  const selected = clips.find((c) => c.id === selectedId);

  return (
    <div className="space-y-5">
      <ClipCalendar
        clips={clips}
        todos={todos}
        initialDay={initialDay}
        onOpen={setSelectedId}
        onTodosChanged={onChanged}
      />

      {scheduled.length > 0 && (
        <section className="rounded-[28px] border border-white/70 bg-white/55 p-4 shadow-glass backdrop-blur-2xl">
          <h2 className="mb-3 text-sm font-semibold">คลิปที่จะลงเร็วๆ นี้</h2>
          <ul className="space-y-2">
            {scheduled.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className="flex w-full items-center gap-3 rounded-2xl bg-white/50 p-2 text-left transition hover:bg-white/80"
                >
                  <CoverImage coverId={c.cover_drive_id} alt={c.title} width={120} className="h-12 w-9 shrink-0 rounded-xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{c.title}</span>
                    <span className="flex items-center gap-1 truncate text-xs text-muted">
                      <CalendarClock className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                      {formatDateTime(c.publish_at as string)}
                      {productName(c.product_id) ? ` · ${productName(c.product_id)}` : ""}
                    </span>
                  </span>
                  <StatusBadge status={c.status} />
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {selected && <ClipDetail clip={selected} onClose={() => setSelectedId(null)} onChanged={onChanged} />}
    </div>
  );
}