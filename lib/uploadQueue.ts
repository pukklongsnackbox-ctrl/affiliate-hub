// คิวอัปโหลดเบื้องหลัง: เก็บอยู่ในตัวแปรของโมดูล จึงอัปโหลดต่อได้แม้เปลี่ยนหน้า/ปิดป๊อปอัพ
// (ถ้าปิดแท็บเบราว์เซอร์หรือรีเฟรชหน้า การอัปโหลดที่ค้างอยู่จะหยุด)

export type UploadState = "wait" | "up" | "done" | "error";

export type UploadJob = {
  id: number;
  label: string;
  state: UploadState;
  percent: number;
  error?: string;
};

type Internal = UploadJob & { run: (onProgress: (percent: number) => void) => Promise<void> };

let jobs: Internal[] = [];
let snapshot: UploadJob[] = [];
let nextId = 1;
let working = false;
let guardAttached = false;
const listeners = new Set<() => void>();
const EMPTY: UploadJob[] = [];

function emit() {
  snapshot = jobs.map((j) => ({
    id: j.id,
    label: j.label,
    state: j.state,
    percent: j.percent,
    error: j.error,
  }));
  listeners.forEach((l) => l());
}

export function subscribeUploads(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const getUploadsSnapshot = (): UploadJob[] => snapshot;
export const getUploadsServerSnapshot = (): UploadJob[] => EMPTY;

function patch(id: number, p: Partial<UploadJob>) {
  jobs = jobs.map((j) => (j.id === id ? { ...j, ...p } : j));
  emit();
}

function attachGuard() {
  if (guardAttached || typeof window === "undefined") return;
  guardAttached = true;
  window.addEventListener("beforeunload", (e) => {
    if (jobs.some((j) => j.state === "wait" || j.state === "up")) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
}

async function work() {
  if (working) return;
  working = true;
  try {
    for (;;) {
      const job = jobs.find((j) => j.state === "wait");
      if (!job) break;
      patch(job.id, { state: "up", percent: 0, error: undefined });
      try {
        await job.run((percent) => patch(job.id, { percent }));
        patch(job.id, { state: "done", percent: 100 });
      } catch (err) {
        patch(job.id, {
          state: "error",
          error: err instanceof Error ? err.message : "อัปโหลดไม่สำเร็จ",
        });
      }
      if (typeof window !== "undefined") window.dispatchEvent(new Event("uploads-changed"));
    }
  } finally {
    working = false;
  }
}

export function enqueueUploads(
  items: { label: string; run: (onProgress: (percent: number) => void) => Promise<void> }[]
): void {
  attachGuard();
  for (const it of items) {
    jobs = [...jobs, { id: nextId++, label: it.label, state: "wait", percent: 0, run: it.run }];
  }
  emit();
  void work();
}

export function retryUpload(id: number): void {
  patch(id, { state: "wait", percent: 0, error: undefined });
  void work();
}

export function dismissUpload(id: number): void {
  jobs = jobs.filter((j) => j.id !== id || j.state === "up" || j.state === "wait");
  emit();
}

export function clearFinishedUploads(): void {
  jobs = jobs.filter((j) => j.state === "wait" || j.state === "up");
  emit();
}