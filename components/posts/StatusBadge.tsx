export const STATUS_COLORS: Record<string, string> = {
  "ไอเดีย": "bg-zinc-100 text-zinc-600",
  "ตัดแล้ว": "bg-amber-50 text-amber-700",
  "พร้อมลง": "bg-accent-soft text-accent",
  "ลงแล้ว": "bg-emerald-50 text-emerald-700",
};

type Props = {
  status: string;
};

export default function StatusBadge({ status }: Props) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-medium shadow-sm ${
        STATUS_COLORS[status] ?? STATUS_COLORS["ไอเดีย"]
      }`}
    >
      {status}
    </span>
  );
}