import type { TextareaHTMLAttributes } from "react";

export default function Textarea({
  className = "",
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`w-full resize-y rounded-2xl border border-white/70 bg-white/60 px-4 py-3 text-sm shadow-[inset_0_1px_2px_rgb(60_70_140/0.08)] outline-none transition placeholder:text-muted focus:border-accent focus:bg-white/80 focus:ring-4 focus:ring-accent/15 ${className}`}
      {...props}
    />
  );
}