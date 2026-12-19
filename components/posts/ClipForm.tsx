"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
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
import { enqueueUploads } from "@/lib/uploadQueue";

type Props = {
  clip?: Clip; // ถ้ามี = โหมดแก้ไขคลิปเดิม ถ้าไม่มี = สร้างคลิปใหม่
  onDone: (notice?: string) => void;
  onCancel?: () => void;
};

function todayLocal(): string {
  return new Date().toLocaleDateString("en-CA");
}

// กล่องแยกส่วนในฟอร์ม (หัวข้อ + คำอธิบายสั้นๆ)
function Block({
  step,
  title,
  hint,
  children,
}: {
  step: number;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 md:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
          {step}
        </span>
        <div>
          <h2 className="text-base font-semibold leading-6">{title}</h2>
          {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

export default function ClipForm({ clip, onDone, onCancel }: Props) {
  const editing = Boolean(clip);
  const { confirm, dialog } = useConfirm();

  const [description, setDescription] = useState(clip?.description ?? "");
  const [productId, setProductId] = useState(clip?.product_id ?? "");
  const [script, setScript] = useState(clip?.script ?? "");
  const [products, setProducts] = useState<Product[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);

  const [shots, setShots] = useState<Shot[]>([]);
  const [allClips, setAllClips] = useState<Clip[]>([]);
  const [footages, setFootages] = useState<Footage[]>([]);
  const [shotIds, setShotIds] = useState<string[]>(clip?.shot_ids ?? []);
  const [hookId, setHookId] = useState(clip?.hook_shot_id ?? "");
  const [footageIds, setFootageIds] = useState<string[]>(clip?.footage_ids ?? []);

  useEffect(() => {
    fetchProducts().then(setProducts).catch(() => setProducts([]));
    fetchTemplates().then(setTemplates).catch(() => setTemplates([]));
    fetchShots().then(setShots).catch(() => setShots([]));
    fetchClips().then(setAllClips).catch(() => setAllClips([]));
    fetchFootages().then(setFootages).catch(() => setFootages([]));
  }, []);
  const usage = useMemo(() => shotUsage(allClips, clip?.id), [allClips, clip?.id]);
  const [editDate, setEditDate] = useState(clip?.edit_date ?? todayLocal());
  const [publishAt, setPublishAt] = useState(
    toDateTimeLocal(clip?.publish_at ?? null)
  );
  const [status, setStatus] = useState(clip?.status ?? "ตัดแล้ว");
  const [platforms, setPlatforms] = useState<string[]>(clip?.platforms ?? []);
  const [caption, setCaption] = useState(clip?.caption ?? "");
  const [hashtags, setHashtags] = useState(clip?.hashtags ?? "");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  const bannedHits = useMemo(
    () => findBannedWords(`${caption} ${hashtags}`),
    [caption, hashtags]
  );

  function togglePlatform(name: string) {
    setPlatforms((prev) =>
      prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name]
    );
  }

  function buildPayload(): NewClip {
    return {
      description: description.trim() || null,
      product_id: productId || null,
      script: script.trim() || null,
      status,
      edit_date: editDate,
      publish_at: publishAt ? new Date(publishAt).toISOString() : null,
      caption: caption.trim() || null,
      hashtags: hashtags.trim() || null,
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

  const body = (
    <>
      <Block
        step={1}
        title="ข้อมูลคลิป"
        hint="ชื่อคลิปตั้งให้อัตโนมัติจากวันที่ตัด เช่น 1612-2026_01 (ลำดับของคลิปในวันนั้น)"
      >
        <Field label="วันที่ตัดคลิป">
          <Input
            required
            type="date"
            value={editDate}
            onChange={(e) => setEditDate(e.target.value)}
            disabled={saving}
          />
        </Field>
        <Field
          label="คำบรรยายสั้นๆ (ไม่ใส่ก็ได้)"
          hint="ช่วยให้รู้ว่าคลิปนี้เกี่ยวกับอะไร เช่น รีวิวหูฟังบลูทูธ"
        >
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="คลิปนี้เกี่ยวกับ..."
            disabled={saving}
          />
        </Field>
        <Field
          label="สินค้าที่รีวิว (ไม่ใส่ก็ได้)"
          hint="ผูกกับสินค้าเพื่อให้คำนวณกำไรของสินค้าได้ (เพิ่มสินค้าที่หน้า สินค้า)"
        >
          <Select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            disabled={saving}
          >
            <option value="">ไม่ระบุสินค้า</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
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
      </Block>

      <Block step={2} title="การลง" hint="จะลงเมื่อไหร่ ลงที่ไหน">
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="วันและเวลาที่จะลง">
            <Input
              type="datetime-local"
              value={publishAt}
              onChange={(e) => setPublishAt(e.target.value)}
              disabled={saving}
            />
          </Field>
          <Field label="สถานะ">
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              disabled={saving}
            >
              {CLIP_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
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
                      : "border-line bg-surface text-muted hover:text-ink"
                  }`}
                >
                  {on && <Check className="h-3.5 w-3.5" strokeWidth={2} />}
                  {name}
                </button>
              );
            })}
          </div>
        </div>
      </Block>

      <Block step={3} title="แคปชั่นและแฮชแท็ก" hint="ข้อความที่จะใช้ตอนโพสต์จริง">
        {templates.some((t) => t.kind === "caption") && (
          <Select
            value=""
            onChange={(e) => {
              const t = templates.find((x) => x.id === e.target.value);
              if (t) setCaption(caption.trim() ? `${caption.trim()}\n\n${t.body}` : t.body);
            }}
            disabled={saving}
            aria-label="ใส่แคปชั่นจากเทมเพลต..."
          >
            <option value="">ใส่แคปชั่นจากเทมเพลต...</option>
            {templates
              .filter((t) => t.kind === "caption")
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
          </Select>
        )}
        <Field label="แคปชั่น">
          <Textarea
            rows={4}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="พิมพ์แคปชั่นของคลิป"
            disabled={saving}
          />
        </Field>
        {templates.some((t) => t.kind === "hashtags") && (
          <Select
            value=""
            onChange={(e) => {
              const t = templates.find((x) => x.id === e.target.value);
              if (t) setHashtags(hashtags.trim() ? `${hashtags.trim()} ${t.body}` : t.body);
            }}
            disabled={saving}
            aria-label="ใส่แฮชแท็กจากเทมเพลต..."
          >
            <option value="">ใส่แฮชแท็กจากเทมเพลต...</option>
            {templates
              .filter((t) => t.kind === "hashtags")
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
          </Select>
        )}
        <Field label="แฮชแท็ก">
          <Input
            value={hashtags}
            onChange={(e) => setHashtags(e.target.value)}
            placeholder="#รีวิว #ของดีบอกต่อ"
            disabled={saving}
          />
        </Field>
        <Field
          label="สคริปต์ / บทพูด (ไม่ใส่ก็ได้)"
          hint="เก็บไว้เป็นคลังไอเดียและบทพูดของคลิปนี้"
        >
          <Textarea
            rows={4}
            value={script}
            onChange={(e) => setScript(e.target.value)}
            placeholder="บทพูดหรือโครงเรื่องของคลิป"
            disabled={saving}
          />
        </Field>
        {bannedHits.length > 0 && (
          <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <TriangleAlert
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={1.75}
            />
            <div>
              <p className="font-medium">
                พบคำที่เสี่ยงโดนแพลตฟอร์มจำกัดการเข้าถึง
              </p>
              <p className="mt-1">{bannedHits.join(", ")}</p>
            </div>
          </div>
        )}
      </Block>

      {!editing && (
        <Block
          step={4}
          title="ไฟล์ปกและคลิป"
          hint="ส่งไป Google Drive และตั้งชื่อไฟล์ให้อัตโนมัติ (ข้ามไปเลือกทีหลังได้)"
        >
          <div className="grid gap-5 md:grid-cols-2">
            <FilePicker
              label="ปกคลิป"
              accept="image/*"
              file={coverFile}
              onChange={setCoverFile}
              hint="รูป JPG หรือ PNG (แนะนำแนวตั้ง 9:16)"
              disabled={saving}
            />
            <FilePicker
              label="ไฟล์คลิป"
              accept="video/*"
              file={videoFile}
              onChange={setVideoFile}
              hint="ไฟล์วิดีโอ เช่น MP4"
              disabled={saving}
            />
          </div>
        </Block>
      )}

      {editing && (
        <p className="text-xs text-muted">
          เปลี่ยนหรือลบไฟล์ปกและคลิปได้ที่หน้ารายละเอียดคลิป
        </p>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex justify-end gap-3">
        {onCancel && (
          <Button
            type="button"
            variant="secondary"
            onClick={onCancel}
            disabled={saving}
          >
            ยกเลิก
          </Button>
        )}
        <Button type="submit" disabled={saving}>
          {saving
            ? progress || "กำลังบันทึก..."
            : editing
              ? "บันทึกการแก้ไข"
              : "บันทึกคลิป"}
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