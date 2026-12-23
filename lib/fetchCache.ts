// เร่งความเร็วการเปลี่ยนหน้า: จำผลการดึงข้อมูลจากฐานข้อมูลไว้ชั่วครู่ (30 วินาที)
// กดไปหน้าอื่นแล้วกลับมาจึงขึ้นทันที และทุกครั้งที่มีการเพิ่ม/แก้/ลบข้อมูล ระบบล้างค่าที่จำไว้ให้เอง
// ไฟล์นี้ต้องถูกโหลดก่อนสร้างตัวเชื่อม Supabase (lib/supabase.ts import ไว้บรรทัดแรก)

type Entry = { status: number; statusText: string; headers: [string, string][]; body: string; time: number };

const TTL = 30_000;

if (typeof window !== "undefined") {
  const w = window as unknown as { __fetchCacheInstalled?: boolean };
  if (!w.__fetchCacheInstalled) {
    w.__fetchCacheInstalled = true;
    const original = window.fetch.bind(window);
    const store = new Map<string, Entry>();
    const inflight = new Map<string, Promise<Entry | null>>();
    let version = 0;

    const toResponse = (e: Entry) =>
      new Response(e.body, { status: e.status, statusText: e.statusText, headers: e.headers });

    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (!url.includes("/rest/v1/")) return original(input, init);

      const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
      if (method !== "GET") {
        version++;
        store.clear();
        inflight.clear();
        return original(input, init);
      }

      const h = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      const key = [url, h.get("authorization"), h.get("accept"), h.get("prefer"), h.get("range")].join("|");

      const hit = store.get(key);
      if (hit && Date.now() - hit.time < TTL) return toResponse(hit);

      let pending = inflight.get(key);
      if (!pending) {
        const startVersion = version;
        pending = original(input, init)
          .then(async (res) => {
            if (res.status !== 200) return null;
            const entry: Entry = {
              status: res.status,
              statusText: res.statusText,
              headers: Array.from(res.headers.entries()),
              body: await res.text(),
              time: Date.now(),
            };
            if (startVersion === version) store.set(key, entry);
            return entry;
          })
          .finally(() => inflight.delete(key));
        inflight.set(key, pending);
      }
      const entry = await pending;
      // ตอบไม่สำเร็จ (ไม่ใช่ 200) ให้ดึงใหม่ตรงๆ เพื่อได้ข้อความผิดพลาดจริง
      return entry ? toResponse(entry) : original(input, init);
    };
  }
}

export {};