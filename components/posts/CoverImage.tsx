"use client";

import { useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import { driveThumbnailUrl } from "@/lib/drive";

type Props = {
  coverId: string | null;
  alt: string;
  className?: string;
  width?: number;
};

// แสดงรูปปกจาก Google Drive ถ้ายังไม่มีปก (หรือโหลดไม่ได้) จะแสดงกรอบว่างแทน
export default function CoverImage({
  coverId,
  alt,
  className = "",
  width = 600,
}: Props) {
  const [failed, setFailed] = useState(false);

  if (!coverId || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-zinc-100 text-zinc-400 ${className}`}
      >
        <ImageIcon className="h-6 w-6" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={driveThumbnailUrl(coverId, width)}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}