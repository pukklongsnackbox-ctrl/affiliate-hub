import { getGoogleAccessToken } from "@/lib/server/googleAuth";
import { requireUser } from "@/lib/server/requireUser";

// ย้ายไฟล์ใน Google Drive ไปถังขยะ (กู้คืนได้ภายใน 30 วัน) ใช้ตอนเปลี่ยนหรือลบไฟล์คลิป/ปก

export async function POST(request: Request) {
  if (!(await requireUser(request))) {
    return Response.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  }

  let fileId: unknown;
  try {
    ({ fileId } = await request.json());
  } catch {
    return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }
  if (typeof fileId !== "string" || !/^[\w-]+$/.test(fileId)) {
    return Response.json({ error: "รหัสไฟล์ไม่ถูกต้อง" }, { status: 400 });
  }

  try {
    const token = await getGoogleAccessToken();
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ trashed: true }),
      }
    );

    // 404 = ไฟล์ถูกลบไปแล้วใน Drive ถือว่าเรียบร้อย
    if (!res.ok && res.status !== 404) {
      return Response.json(
        { error: `ย้ายไฟล์ไปถังขยะไม่สำเร็จ (${res.status})` },
        { status: 502 }
      );
    }
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "เกิดข้อผิดพลาด" },
      { status: 500 }
    );
  }
}