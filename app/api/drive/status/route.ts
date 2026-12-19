import { getGoogleAccessToken } from "@/lib/server/googleAuth";
import { requireUser } from "@/lib/server/requireUser";

// เช็คว่าการเชื่อมต่อ Google Drive ยังใช้ได้ไหม (ถ้า refresh token หมดอายุจะตอบ ok: false)
export async function GET(request: Request) {
  if (!(await requireUser(request))) {
    return Response.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  }
  try {
    await getGoogleAccessToken();
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({
      ok: false,
      reason: err instanceof Error ? err.message : "เชื่อมต่อไม่ได้",
    });
  }
}