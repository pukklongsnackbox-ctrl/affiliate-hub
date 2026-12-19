"use client";

import { useState } from "react";
import { Package } from "lucide-react";

type Props = {
  src: string | null | undefined;
  alt: string;
  className?: string;
};

// ภาพสินค้า ถ้าไม่มีหรือโหลดไม่ได้จะแสดงไอคอนกล่องแทน
export default function ProductThumb({ src, alt, className = "h-16 w-16" }: Props) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span
        className={`flex shrink-0 items-center justify-center rounded-2xl bg-white/60 text-muted shadow-[inset_0_1px_0_rgb(255_255_255/0.9)] ${className}`}
      >
        <Package className="h-5 w-5" strokeWidth={1.5} />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-2xl bg-white/60 object-cover ${className}`}
    />
  );
}