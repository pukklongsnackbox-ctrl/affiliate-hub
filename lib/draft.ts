"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

// เก็บข้อมูลที่กรอกค้างไว้ในเครื่อง (localStorage) เพื่อไม่ให้หายเมื่อสลับไปแอปอื่นแล้วหน้าเว็บถูกโหลดใหม่
const PREFIX = "draft:";
const MAX_AGE = 3 * 24 * 60 * 60 * 1000; // เก็บไว้ 3 วัน

type Stored = { t: number; v: Record<string, unknown> };

function read(key: string): Stored | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored;
    if (Date.now() - parsed.t > MAX_AGE) {
      localStorage.removeItem(PREFIX + key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasDraft(key: string): boolean {
  const d = read(key);
  return Boolean(d && Object.keys(d.v).length > 0);
}

export function clearDraft(key: string | null): void {
  if (!key) return;
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // ไม่มี localStorage ก็ไม่เป็นไร
  }
}

function write(key: string, field: string, value: unknown): void {
  try {
    const cur = read(key);
    const next: Stored = { t: Date.now(), v: { ...(cur?.v ?? {}), [field]: value } };
    localStorage.setItem(PREFIX + key, JSON.stringify(next));
  } catch {
    // เต็มหรือถูกปิด ก็ข้ามไป
  }
}

// ใช้แทน useState: ถ้า key เป็น null (เช่น โหมดแก้ไขของเดิม) จะทำงานเหมือน useState ปกติ
export function useDraft<T>(
  key: string | null,
  field: string,
  initial: T
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(initial);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    if (key) {
      const d = read(key);
      if (d && field in d.v) setValue(d.v[field] as T);
    }
    setRestored(true);
  }, [key, field]);

  useEffect(() => {
    if (!key || !restored) return;
    write(key, field, value);
  }, [key, field, value, restored]);

  return [value, setValue];
}

// ล้างฉบับร่างเมื่อออกจากหน้าฟอร์มด้วยตัวเอง (กดกลับ/ยกเลิก/บันทึก) กดเพิ่มใหม่ครั้งหน้าจึงเริ่มจากฟอร์มว่าง
// ถ้าหน้าเว็บถูกโหลดใหม่เองตอนสลับแอป ฟอร์มไม่ได้ถูกปิด ฉบับร่างจึงยังอยู่
export function useDiscardDraftOnLeave(key: string | null): void {
  useEffect(() => {
    if (!key) return;
    return () => clearDraft(key);
  }, [key]);
}