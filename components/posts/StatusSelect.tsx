"use client";

import { STATUS_COLORS } from "@/components/posts/StatusBadge";
import { CLIP_STATUSES } from "@/config/settings";

type Props = {
  value: string;
  onChange: (value: string) => void;
};

export default function StatusSelect({ value, onChange }: Props) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label="สถานะคลิป"
      className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium outline-none ${
        STATUS_COLORS[value] ?? STATUS_COLORS["ไอเดีย"]
      }`}
    >
      {CLIP_STATUSES.map((status) => (
        <option key={status} value={status}>
          {status}
        </option>
      ))}
    </select>
  );
}