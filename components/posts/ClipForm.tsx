"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, TriangleAlert } from "lucide-react";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { useConfirm } from "@/components/ui/useConfirm";
import FilePicker from "@/components/posts/FilePicker";
import FootagePicker from "@/components/footage/FootagePicker";
import ShotPicker from "@/components/studio/ShotPicker";
import { CLIP_STATUSES, PLATFORMS } from "@/config/settings";
import { findBannedWords } from "@/lib/bannedWords";
import {
  clipErrorMessage,
  createClip,
  fetchClips,
  updateClip,
  type Clip,
  type NewClip,
} from "@/lib/clips";
import { uploadClipFile } from "@/lib/driveUpload";
import { fetchFootages, type Footage } from "@/lib/footage";
import { toDateTimeLocal } from "@/lib/format";
import { fetchProducts, type Product } from "@/lib/products";
import { fetchShots, shotUsage, type Shot } from "@/lib/shots";
import { fetchTemplates, type Template } from "@/lib/templates";
import { fileMime } from "@/lib/mime";
import { clearDraft, useDraft } from "@/lib/draft";
import { enqueueUploads } from "@/lib/uploadQueue";

type Props = {
  clip?: Clip; // ถ้ามี = โหมดแก้ไขคลิปเดิม ถ้าไม่มี = สร้างคลิปใหม่
  onDone: (notice?: string) => void;
  onCancel?: () => void;
};

function todayLocal(): string {
  return new Date().toLocaleDateString("en-CA");
}

export default function ClipForm({ clip, onDone, onCancel: cancelProp }: Props) {
  const editing = Boolean(clip);
  const dk = clip ? null : "clip-new";
  const onCancel = cancelProp
    ? () => {
        clearDraft(dk);
        cancelProp();
      }
    : undefined;
  const { confirm, dialog } = useConfirm();

  const [description, setDescription] = useDraft(dk, "description", clip?.description ?? "");
  const [productId, setProductId] = useDraft(dk, "productId", clip?.product_id ?? "");
  const [products, setProducts] = useState<Product[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);

  const [shots, setShots] = useState<Shot[]>([]);
  const [allClips, setAllClips] = useState<Clip[]>([]);
  const [footages, setFootages] = useState<Footage[]>([]);
  const [shotIds, setShotIds] = useDraft<string[]>(dk, "shotIds", clip?.shot_ids ?? []);
  const [hookId, setHookId] = useDraft(dk, "hookId", clip?.hook_shot_id ?? "");
  const [footageIds, setFootageIds] = useDraft<string[]>(dk, "footageIds", clip?.footage_ids ?? []);

  useEffect(() => {
    fetchProducts().then(setProducts).catch(() => setProducts([]));
    fetchTemplates().then(setTemplates).catch(() => setTemplates([]));
    fetchShots().then(setShots).catch(() => setShots([]));
    fetchClips().then(setAllClips).catch(() => setAllClips([]));
    fetchFootages().then(setFootages).catch(() => setFootages([]));
  }, []);
  const usage = useMemo(() => shotUsage(allClips, clip?.id), [allClips, clip?.id]);

  // เปิดจากหน้าสินค้า (/posts/new?product=ID) -> เลือกสินค้านั้นให้เลย
  useEffect(() => {
    if (clip) return;
    try {
      const p = new URLSearchParams(window.location.search).get("product");
      if (p) setProductId(p);
    } catch {
      // อ่านลิงก์ไม่ได้ก็ข้าม
    }
  }, [clip, setProductId]);
  const [editDate, setEditDate] = useDraft(dk, "editDate", clip?.edit_date ?? todayLocal());
  const [publishAt, setPublishAt] = useDraft(dk, "publishAt", 
    toDateTimeLocal(clip?.publish_at ?? null)
  );
  const [status, setStatus] = useDraft(dk, "status", clip?.status ?? "พร้อมลง");
  const [platforms, setPlatforms] = useDraft<string[]>(dk, "platforms", clip?.platforms ?? []);
  // แคปชั่นและแฮชแท็กรวมเป็นช่องเดียว (คลิปเก่าที่แยกไว้ จะถูกรวมให้ตอนเปิดแก้ไข)
  const [caption, setCaption] = useDraft(dk, "caption", 
    [clip?.caption, clip?.hashtags].filter((x) => x && x.trim()).join("\n\n")
  );
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  const bannedHits = useMemo(
    () => findBannedWords(caption),
    [caption]
  );

  // ตรวจชนิดไฟล์เอง (ไม่ใช้ accept เพราะ iPhone จะแปลงไฟล์ก่อนส่งทำให้ช้ามาก)
  function pick(file: File | null, prefix: string, set: (f: File | null) => void, label: string) {
    if (file && !fileMime(file).startsWith(prefix)) {
      setError(`ไฟล์${label}ต้องเป็น${prefix === "image/" ? "รูปภาพ" : "วิดีโอ"}`);
      return;
    }
    setError("");
    set(file);
  }

  function togglePlatform(name: string) {
    setPlatforms((prev) =>
      prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name]
    );
  }

  function buildPayload(): NewClip {
    return {
      description: description.trim() || null,
      product_id: productId || null,
      script: clip?.script ?? null,
      status,
      edit_date: editDate,
      publish_at: publishAt ? new Date(publishAt).toISOString() : null,
      caption: caption.trim() || null,
      hashtags: null,
      platforms,
      shot_ids: shotIds,
      hook_shot_id: hookId || null,
      footage_ids: footageIds,
    };
  }

  async function saveEdit(current: Clip) {
    const ok = await confirm({
      title: "บันทึกการแก้ไข?",
      message: `ข้อมูลของคลิป ${current.title} จะถูกเปลี่ยนตามที่คุณแก้ไข`,
      confirmLabel: "บันทึก",
    });
    if (!ok) return;

    setSaving(true);
    setError("");
    try {
      await updateClip(current, buildPayload());
      onDone();
    } catch (err) {
      setError(clipErrorMessage(err));
      setSaving(false);
    }
  }

  async function createNew() {
    setSaving(true);
    setError("");
    setProgress("");

    let created: Clip;
    try {
      created = await createClip(buildPayload());
    } catch (err) {
      setError(clipErrorMessage(err));
      setSaving(false);
      return;
    }

    // อัปโหลดไฟล์เบื้องหลัง: บันทึกคลิปเสร็จก็ไปหน้าอื่นได้เลย
    const jobs: {
      label: string;
      run: (onProgress: (percent: number) => void) => Promise<void>;
    }[] = [];
    if (coverFile) {
      jobs.push({
        label: `${created.title} · ปก`,
        run: (p) => uploadClipFile(created, "cover", coverFile, p),
      });
    }
    if (videoFile) {
      jobs.push({
        label: `${created.title} · คลิป`,
        run: (p) => uploadClipFile(created, "video", videoFile, p),
      });
    }
    let notice: string | undefined;
    if (jobs.length > 0) {
      enqueueUploads(jobs);
      notice =
        "บันทึกคลิปแล้ว กำลังอัปโหลดไฟล์ไป Google Drive เบื้องหลัง ดูความคืบหน้าที่กล่องมุมขวาล่าง (อย่าปิดแท็บเบราว์เซอร์จนกว่าจะเสร็จ)";
    }

    clearDraft(dk);
    setSaving(false);
    onDone(notice);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (clip) {
      await saveEdit(clip);
    } else {
      await createNew();
    }
  }

  const captionTemplates = templates;

  const body = (
    <>
      {!editing && (
        <section className="rounded-[28px] border border-white/70 bg-white/55 p-5 shadow-glass backdrop-blur-2xl">
          <h2 className="mb-1 text-base font-semibold">1. เลือกไฟล์</h2>
          <p className="mb-4 text-sm text-muted">
            ส่งไป Google Drive ให้เอง ตั้งชื่อไฟล์ให้อัตโนมัติ (ข้ามไปเลือกทีหลังได้)
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <FilePicker
              label="ปกคลิป"
              accept=""
              file={coverFile}
              onChange={(f) => pick(f, "image/", setCoverFile, "ปก")}
              hint="รูปภาพ (แนะนำแนวตั้ง)"
              disabled={saving}
            />
            <FilePicker
              label="ไฟล์คลิป"
              accept=""
              file={videoFile}
              onChange={(f) => pick(f, "video/", setVideoFile, "คลิป")}
              hint="ไฟล์วิดีโอ"
              disabled={saving}
            />
          </div>
        </section>
      )}

      <section className="rounded-[28px] border border-white/70 bg-white/55 p-5 shadow-glass backdrop-blur-2xl">
        <h2 className="mb-4 text-base font-semibold">{editing ? "ข้อมูลหลัก" : "2. สินค้าและแคปชั่น"}</h2>
        <div className="space-y-4">
          <Field label="สินค้าที่รีวิว (ไม่ใส่ก็ได้)">
            <Select value={productId} onChange={(e) => setProductId(e.target.value)} disabled={saving}>
              <option value="">ไม่ระบุสินค้า</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="แคปชั่น + แฮชแท็ก" hint="พิมพ์รวมกันได้เลย แล้วกดคัดลอกครั้งเดียวไปวางตอนโพสต์">
            {captionTemplates.length > 0 && (
              <div className="mb-2">
                <Select
                  value=""
                  onChange={(e) => {
                    const t = templates.find((x) => x.id === e.target.value);
                    if (t) setCaption(caption.trim() ? `${caption.trim()}\n\n${t.body}` : t.body);
                  }}
                  disabled={saving}
                  aria-label="ใส่ข้อความจากเทมเพลต"
                >
                  <option value="">ใส่ข้อความจากเทมเพลตที่บันทึกไว้...</option>
                  {captionTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <Textarea
              rows={5}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={"พิมพ์แคปชั่นของคลิป\n#รีวิว #ของดีบอกต่อ"}
              disabled={saving}
            />
          </Field>
          {bannedHits.length > 0 && (
            <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <div>
                <p className="font-medium">พบคำที่เสี่ยงโดนแพลตฟอร์มจำกัดการเข้าถึง</p>
                <p className="mt-1">{bannedHits.join(", ")}</p>
              </div>
            </div>
          )}
        </div>
      </section>

      <details
        open={editing}
        className="group rounded-[28px] border border-white/70 bg-white/45 p-5 shadow-glass backdrop-blur-2xl"
      >
        <summary className="cursor-pointer list-none text-base font-semibold">
          ตัวเลือกเพิ่มเติม
          <span className="ml-2 text-sm font-normal text-muted">
            วันที่ลง แพลตฟอร์ม สถานะ ช็อต ฟุตเทจ (ไม่ต้องกรอกก็ได้)
          </span>
        </summary>
        <div className="mt-5 space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="วันและเวลาที่จะลง">
              <Input type="datetime-local" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} disabled={saving} />
            </Field>
            <Field label="สถานะ">
              <Select value={status} onChange={(e) => setStatus(e.target.value)} disabled={saving}>
                {CLIP_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="วันที่ตัดคลิป" hint="ใช้ตั้งชื่ออัตโนมัติ เช่น 1612-2026_01">
              <Input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} disabled={saving} />
            </Field>
            <Field label="คำบรรยายสั้นๆ">
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="เช่น รีวิวหูฟังบลูทูธ" disabled={saving} />
            </Field>
          </div>
          <div>
            <span className="mb-1.5 block text-sm font-medium">แพลตฟอร์ม</span>
            <div className="flex flex-wrap gap-2">
              {PLATFORMS.map((name) => {
                const on = platforms.includes(name);
                return (
                  <button
                    type="button"
                    key={name}
                    disabled={saving}
                    onClick={() => togglePlatform(name)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition ${
                      on
                        ? "border-accent bg-accent-soft font-medium text-accent"
                        : "border-white/70 bg-white/50 text-muted hover:text-ink"
                    }`}
                  >
                    {on && <Check className="h-3.5 w-3.5" strokeWidth={2} />}
                    {name}
                  </button>
                );
              })}
            </div>
          </div>
          <ShotPicker
            shots={shots}
            usage={usage}
            selected={shotIds}
            hook={hookId}
            onChange={(s, h) => {
              setShotIds(s);
              setHookId(h);
            }}
            disabled={saving}
          />
          {productId && (
            <FootagePicker
              footages={footages.filter((f) => f.product_id === productId)}
              selected={footageIds}
              onChange={setFootageIds}
              disabled={saving}
            />
          )}
        </div>
      </details>

      {editing && (
        <p className="text-xs text-muted">เปลี่ยนหรือลบไฟล์ปกและคลิปได้ที่หน้ารายละเอียดคลิป</p>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex justify-end gap-3">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>
            ยกเลิก
          </Button>
        )}
        <Button type="submit" disabled={saving}>
          {saving ? progress || "กำลังบันทึก..." : editing ? "บันทึกการแก้ไข" : "บันทึกคลิป"}
        </Button>
      </div>
    </>
  );

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        {body}
      </form>
      {dialog}
    </>
  );
}