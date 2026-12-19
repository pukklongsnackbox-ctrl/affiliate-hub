"use client";

import type { ReactNode } from "react";
import { Search, X } from "lucide-react";
import Select from "@/components/ui/Select";
import SectionCard from "@/components/ui/SectionCard";
import { CLIP_STATUSES, PLATFORMS } from "@/config/settings";
import {
  DEFAULT_FILTERS,
  isFiltering,
  type FilterState,
  type SortMode,
} from "@/lib/clipFilters";

type Props = {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  months: { key: string; label: string }[];
};

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition ${
        active
          ? "border-accent bg-accent-soft font-medium text-accent"
          : "border-line bg-surface text-muted hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

// ตัวกรองคลิป 
export default function ClipFilters({ filters, onChange, months }: Props) {
  function set(patch: Partial<FilterState>) {
    onChange({ ...filters, ...patch });
  }

  return (
    <SectionCard
      title="ค้นหาและกรอง"
      action={
        isFiltering(filters) ? (
          <button
            type="button"
            onClick={() =>
              onChange({ ...DEFAULT_FILTERS, sort: filters.sort })
            }
            className="inline-flex items-center gap-1 text-sm text-muted transition hover:text-ink"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            ล้าง
          </button>
        ) : undefined
      }
    >
      <div className="space-y-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            strokeWidth={1.75}
          />
          <input
            type="search"
            value={filters.search}
            onChange={(e) => set({ search: e.target.value })}
            placeholder="ค้นหารหัสคลิป คำบรรยาย แคปชั่น หรือแฮชแท็ก"
            className="w-full rounded-xl border border-line bg-surface py-3 pl-11 pr-4 text-sm outline-none transition placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent/10"
          />
        </div>

        <div>
          <span className="mb-2 block text-xs text-muted">สถานะ</span>
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0">
            <Chip active={!filters.status} onClick={() => set({ status: "" })}>
              ทั้งหมด
            </Chip>
            {CLIP_STATUSES.map((status) => (
              <Chip
                key={status}
                active={filters.status === status}
                onClick={() => set({ status })}
              >
                {status}
              </Chip>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <span className="mb-2 block text-xs text-muted">แพลตฟอร์ม</span>
            <Select
              value={filters.platform}
              onChange={(e) => set({ platform: e.target.value })}
              aria-label="กรองตามแพลตฟอร์ม"
            >
              <option value="">ทุกแพลตฟอร์ม</option>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <span className="mb-2 block text-xs text-muted">เดือนที่ตัด</span>
            <Select
              value={filters.month}
              onChange={(e) => set({ month: e.target.value })}
              aria-label="กรองตามเดือนที่ตัด"
            >
              <option value="">ทุกเดือน</option>
              {months.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <span className="mb-2 block text-xs text-muted">เรียงลำดับ</span>
            <Select
              value={filters.sort}
              onChange={(e) => set({ sort: e.target.value as SortMode })}
              aria-label="เรียงลำดับ"
            >
              <option value="newest">เพิ่มล่าสุดก่อน</option>
              <option value="oldest">เพิ่มเก่าสุดก่อน</option>
              <option value="publish">เรียงตามวันที่ลง</option>
            </Select>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}