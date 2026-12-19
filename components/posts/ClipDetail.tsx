"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ExternalLink, Pencil, Trash2, X } from "lucide-react";
import ClipForm from "@/components/posts/ClipForm";
import CoverImage from "@/components/posts/CoverImage";
import DriveUploadButton from "@/components/posts/DriveUploadButton";
import StatusSelect from "@/components/posts/StatusSelect";
import CopyButton from "@/components/ui/CopyButton";
import { useConfirm } from "@/components/ui/useConfirm";
import type { DriveKind } from "@/config/drive";
import {
  clipErrorMessage,
  trashClip,
  updateClipStatus,
  type Clip,
} from "@/lib/clips";
import { removeClipFile } from "@/lib/driveUpload";
import { formatBaht } from "@/lib/equipment";
import { formatDate, formatDateTime } from "@/lib/format";
import ProductThumb from "@/components/products/ProductThumb";
import { fetchProducts, type Product } from "@/lib/products";
import { fetchSales, type Sale } from "@/lib/sales";

type Props = {
  clip: Clip;
  onClose: () => void;
  onChanged: () => void;
};

function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-white/70 bg-white/55 p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

// แถวไฟล์ใน Drive: ถ้ามีไฟล์แล้วโชว์ชื่อไฟล์เป็นลิงก์ + ปุ่มจัดการ ถ้ายังไม่มีโชว์ปุ่มอัปโหลด
function DriveFileRow({
  label,
  url,
  fileName,
  openLabel,
  uploader,
  actions,
}: {
  label: string;
  url: string | null;
  fileName: string | null;
  openLabel: string;
  uploader: ReactNode;
  actions: ReactNode;
}) {
  if (!url) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="w-8 shrink-0 text-xs text-muted">{label}</span>
        {uploader}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-3">
        <span className="w-8 shrink-0 text-xs text-muted">{label}</span>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-w-0 items-center gap-1.5 text-accent hover:underline"
        >
          <span className="truncate">{fileName ?? openLabel}</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
        </a>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-11">
        <CopyButton text={url} label="คัดลอกลิงก์" />
        {actions}
      </div>
    </div>
  );
}

export default function ClipDetail({ clip, onClose, onChanged }: Props) {
  const { confirm, dialog } = useConfirm();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);

  useEffect(() => {
    fetchProducts().then(setProducts).catch(() => setProducts([]));
    fetchSales().then(setSales).catch(() => setSales([]));
  }, []);

  const product = products.find((p) => p.id === clip.product_id);
  const mySales = sales.filter((s) => s.clip_id === clip.id);
  const myOrders = mySales.reduce((sum, s) => sum + s.orders, 0);
  const myCommission = mySales.reduce((sum, s) => sum + s.commission_amount, 0);

  // กด Esc เพื่อปิด และล็อกการเลื่อนหน้าด้านหลัง
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  async function handleStatus(status: string) {
    try {
      setError("");
      await updateClipStatus(clip.id, status);
      onChanged();
    } catch (err) {
      setError(clipErrorMessage(err));
    }
  }

  async function handleTrash() {
    const ok = await confirm({
      title: "ย้ายคลิปไปถังขยะ?",
      message: (
        <>
          คลิป <span className="font-medium text-ink">{clip.title}</span>{" "}
          จะถูกซ่อนจากรายการ ข้อมูลยังไม่ถูกลบถาวร
          และไฟล์ใน Google Drive ยังอยู่เหมือนเดิม
        </>
      ),
      confirmLabel: "ย้ายไปถังขยะ",
      tone: "danger",
    });
    if (!ok) return;

    try {
      setError("");
      await trashClip(clip.id);
      onChanged();
      onClose();
    } catch (err) {
      setError(clipErrorMessage(err));
    }
  }

  async function handleRemoveFile(kind: DriveKind) {
    const ok = await confirm({
      title: kind === "video" ? "ลบไฟล์คลิป?" : "ลบปกคลิป?",
      message:
        "ไฟล์ใน Google Drive จะถูกย้ายไปถังขยะ (กู้คืนได้ภายใน 30 วัน) และลิงก์ในคลิปนี้จะหายไป",
      confirmLabel: "ลบไฟล์",
      tone: "danger",
    });
    if (!ok) return;

    try {
      setError("");
      await removeClipFile(clip, kind);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ลบไฟล์ไม่สำเร็จ");
    }
  }

  function renderFileRow(kind: DriveKind) {
    const isVideo = kind === "video";
    const accept = isVideo ? "video/*" : "image/*";

    return (
      <DriveFileRow
        label={isVideo ? "คลิป" : "ปก"}
        url={isVideo ? clip.video_drive_url : clip.cover_drive_url}
        fileName={isVideo ? clip.video_file_name : clip.cover_file_name}
        openLabel={isVideo ? "เปิดคลิป" : "เปิดปก"}
        uploader={
          <DriveUploadButton
            clip={clip}
            kind={kind}
            accept={accept}
            label={isVideo ? "อัปโหลดคลิป" : "อัปโหลดปก"}
            hasFile={false}
            onDone={onChanged}
          />
        }
        actions={
          <>
            <DriveUploadButton
              clip={clip}
              kind={kind}
              accept={accept}
              label="เปลี่ยนไฟล์"
              hasFile
              onDone={onChanged}
            />
            <button
              type="button"
              onClick={() => handleRemoveFile(kind)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs text-muted transition hover:border-red-200 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              ลบไฟล์
            </button>
          </>
        }
      />
    );
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/25 backdrop-blur-sm md:items-center md:p-6"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={clip.title}
          onClick={(e) => e.stopPropagation()}
          className="max-h-[92vh] w-full overflow-y-auto rounded-t-[32px] border border-white/70 bg-white/80 shadow-[inset_0_1px_0_rgb(255_255_255),0_30px_80px_-20px_rgb(40_50_120/0.45)] backdrop-blur-2xl md:max-w-3xl md:rounded-[32px]"
        >
          <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-white/70 px-5 py-4 backdrop-blur-2xl md:px-7">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-semibold tracking-tight">
                {editing ? "แก้ไขคลิป" : clip.title}
              </h2>
              {!editing && clip.description && (
                <p className="mt-0.5 text-sm text-muted">{clip.description}</p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {!editing && (
                <button
                  onClick={() => setEditing(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm text-muted transition hover:bg-zinc-100 hover:text-ink"
                >
                  <Pencil className="h-4 w-4" strokeWidth={1.75} />
                  แก้ไข
                </button>
              )}
              <button
                onClick={onClose}
                aria-label="ปิด"
                className="rounded-xl p-1.5 text-muted transition hover:bg-zinc-100 hover:text-ink"
              >
                <X className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {editing ? (
            <div className="p-5 md:p-7">
              <ClipForm
                clip={clip}
                onDone={() => {
                  setEditing(false);
                  onChanged();
                }}
                onCancel={() => setEditing(false)}
              />
            </div>
          ) : (
            <div className="grid gap-5 p-5 md:grid-cols-[220px_1fr] md:p-7">
              <CoverImage
                coverId={clip.cover_drive_id}
                alt={clip.title}
                width={800}
                className="aspect-[9/16] w-40 rounded-2xl md:w-full"
              />

              <div className="space-y-4">
                <Panel title="การลง">
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-muted">สถานะ</dt>
                      <dd className="mt-1">
                        <StatusSelect
                          value={clip.status}
                          onChange={handleStatus}
                        />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">วันที่ตัดคลิป</dt>
                      <dd className="mt-1 text-sm">
                        {clip.edit_date ? formatDate(clip.edit_date) : "ไม่ระบุ"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">วันและเวลาที่จะลง</dt>
                      <dd className="mt-1 text-sm">
                        {clip.publish_at
                          ? formatDateTime(clip.publish_at)
                          : "ยังไม่กำหนด"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">แพลตฟอร์ม</dt>
                      <dd className="mt-1 text-sm">
                        {clip.platforms.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {clip.platforms.map((p) => (
                              <span
                                key={p}
                                className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs text-muted"
                              >
                                {p}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted">ยังไม่เลือก</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </Panel>

                <Panel title="สินค้าและยอดขายของคลิปนี้">
                  <dl className="grid gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-3">
                      <dt className="text-xs text-muted">สินค้าที่รีวิว</dt>
                      <dd className="mt-1 text-sm">
                        {product ? (
                          <span className="flex items-center gap-3">
                            <ProductThumb
                              src={product.image_url}
                              alt={product.name}
                              className="h-14 w-14 shrink-0 rounded-2xl"
                            />
                            <span className="font-medium">{product.name}</span>
                          </span>
                        ) : (
                          <span className="text-muted">ยังไม่ผูกสินค้า (กดแก้ไขเพื่อเลือก)</span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">ออเดอร์</dt>
                      <dd className="mt-1 text-sm font-medium">{myOrders}</dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-muted">ค่าคอมที่ได้</dt>
                      <dd className="mt-1 text-sm font-medium text-emerald-600">
                        {formatBaht(myCommission)}
                      </dd>
                    </div>
                  </dl>
                </Panel>

                <Panel title="ไฟล์ใน Google Drive">
                  <div className="space-y-4">
                    {renderFileRow("video")}
                    {renderFileRow("cover")}
                  </div>
                </Panel>

                <Panel
                  title="แคปชั่น"
                  action={
                    clip.caption ? (
                      <CopyButton text={clip.caption} label="คัดลอก" />
                    ) : undefined
                  }
                >
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">
                    {clip.caption || (
                      <span className="text-muted">ยังไม่มีแคปชั่น</span>
                    )}
                  </p>
                </Panel>

                <Panel
                  title="แฮชแท็ก"
                  action={
                    clip.hashtags ? (
                      <CopyButton text={clip.hashtags} label="คัดลอก" />
                    ) : undefined
                  }
                >
                  <p className="text-sm text-accent">
                    {clip.hashtags || (
                      <span className="text-muted">ยังไม่มีแฮชแท็ก</span>
                    )}
                  </p>
                </Panel>

                {clip.script && (
                  <Panel
                    title="สคริปต์ / บทพูด"
                    action={<CopyButton text={clip.script} label="คัดลอก" />}
                  >
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">
                      {clip.script}
                    </p>
                  </Panel>
                )}

                {error && <p className="text-sm text-red-600">{error}</p>}

                <div className="flex justify-end pt-1">
                  <button
                    onClick={handleTrash}
                    className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-muted transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                    ย้ายไปถังขยะ
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      {dialog}
    </>
  );
}