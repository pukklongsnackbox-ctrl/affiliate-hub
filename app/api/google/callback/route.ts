// Google ส่งผู้ใช้กลับมาที่นี่หลังกดอนุญาต เราแลก code เป็น refresh token แล้วแสดงให้คัดลอกไปวางใน .env.local
// ใช้ครั้งเดียวบนเครื่องคุณ ปิดตัวเองเมื่อขึ้นเว็บจริง

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function page(title: string, bodyHtml: string, status = 200): Response {
  const html = `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 640px; margin: 48px auto; padding: 0 20px; color: #18181b; line-height: 1.7; }
  textarea { width: 100%; height: 120px; font-family: monospace; font-size: 13px; padding: 12px; border: 1px solid #e8e8ec; border-radius: 12px; }
  code { background: #f4f4f5; padding: 2px 6px; border-radius: 6px; }
  .warn { background: #fffbeb; border: 1px solid #fde68a; border-radius: 12px; padding: 12px 16px; }
</style>
</head>
<body>${bodyHtml}</body>
</html>`;
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function GET(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return new Response("Not found", { status: 404 });
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const googleError = url.searchParams.get("error");

  if (googleError || !code) {
    return page(
      "เชื่อมไม่สำเร็จ",
      `<h1>เชื่อม Google Drive ไม่สำเร็จ</h1>
       <p>Google แจ้งว่า: <code>${escapeHtml(googleError ?? "ไม่พบรหัสอนุญาต")}</code></p>
       <p>ลองเปิด <code>/api/google/connect</code> ใหม่อีกครั้ง</p>`,
      400
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return page(
      "ตั้งค่าไม่ครบ",
      `<h1>ตั้งค่าไม่ครบ</h1><p>ยังไม่ได้ใส่ GOOGLE_CLIENT_ID หรือ GOOGLE_CLIENT_SECRET ในไฟล์ .env.local</p>`,
      500
    );
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: `${url.origin}/api/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  const data = await res.json();

  if (!res.ok || !data.refresh_token) {
    const reason = data.error_description ?? data.error ?? "ไม่ได้รับ refresh token";
    return page(
      "เชื่อมไม่สำเร็จ",
      `<h1>เชื่อม Google Drive ไม่สำเร็จ</h1>
       <p>สาเหตุ: <code>${escapeHtml(String(reason))}</code></p>
       <p>ถ้าเคยเชื่อมแอปนี้มาก่อน ให้ไปที่ myaccount.google.com/permissions ลบแอปนี้ออก แล้วเปิด <code>/api/google/connect</code> ใหม่</p>`,
      400
    );
  }

  return page(
    "เชื่อมสำเร็จ",
    `<h1>เชื่อม Google Drive สำเร็จ</h1>
     <p>คัดลอกข้อความในกล่องด้านล่างทั้งหมด แล้วนำไปวางเป็นบรรทัดใหม่ในไฟล์ <code>.env.local</code></p>
     <textarea readonly onclick="this.select()">GOOGLE_REFRESH_TOKEN=${escapeHtml(data.refresh_token)}</textarea>
     <p>จากนั้นกด Ctrl + S เพื่อเซฟ และรีสตาร์ท <code>npm run dev</code> (กด Ctrl + C แล้วพิมพ์ <code>npm run dev</code> ใหม่)</p>
     <p class="warn">รหัสนี้เปรียบเหมือนกุญแจเข้า Drive ของคุณ ห้ามส่งให้ใคร ห้ามโพสต์ ห้ามถ่ายภาพหน้าจอส่งในแชท</p>`
  );
}