import { getGoogleAccessToken } from "@/lib/server/googleAuth";
import { requireUser } from "@/lib/server/requireUser";

// ดูพื้นที่ Google Drive ที่ใช้ไป / ทั้งหมด (ใช้เตือนก่อนพื้นที่เต็ม)
export async function GET(request: Request) {
  if (!(await requireUser(request))) {
    return Response.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  }
  try {
    const token = await getGoogleAccessToken();
    const res = await fetch(
      "https://www.googleapis.com/drive/v3/about?fields=storageQuota",
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) {
      return Response.json({ ok: false, reason: `อ่านพื้นที่ไม่ได้ (${res.status})` });
    }
    const data = await res.json();
    const q = data.storageQuota ?? {};
    const limit = Number(q.limit ?? 0);
    const usage = Number(q.usage ?? 0);
    return Response.json({ ok: true, limit, usage });
  } catch (err) {
    return Response.json({
      ok: false,
      reason: err instanceof Error ? err.message : "เชื่อมต่อไม่ได้",
    });
  }
}