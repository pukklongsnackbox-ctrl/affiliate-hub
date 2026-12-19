import { getGoogleAccessToken } from "@/lib/server/googleAuth";
import { requireUser } from "@/lib/server/requireUser";

// ขั้นที่ 3 ของการอัปโหลด: ตั้งสิทธิ์ไฟล์เป็น "ใครมีลิงก์ก็ดูได้" แล้วส่งลิงก์กลับไปให้เว็บบันทึก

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
    const headers = {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };

    const permission = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}/permissions`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({ role: "reader", type: "anyone" }),
      }
    );
    if (!permission.ok) {
      return Response.json(
        { error: `ตั้งสิทธิ์แชร์ไฟล์ไม่สำเร็จ (${permission.status})` },
        { status: 502 }
      );
    }

    const meta = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?fields=id,webViewLink`,
      { headers }
    );
    const data = await meta.json();
    if (!meta.ok || !data.webViewLink) {
      return Response.json(
        { error: `อ่านลิงก์ไฟล์ไม่สำเร็จ (${meta.status})` },
        { status: 502 }
      );
    }

    return Response.json({ fileId: data.id, url: data.webViewLink });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "เกิดข้อผิดพลาด" },
      { status: 500 }
    );
  }
}