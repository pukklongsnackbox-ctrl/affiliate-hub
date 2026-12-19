// หน้าเชื่อม Google Drive (ใช้ครั้งเดียวตอนตั้งค่า เฉพาะบนเครื่องคุณ ปิดตัวเองเมื่อขึ้นเว็บจริง)

export async function GET(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return new Response("Not found", { status: 404 });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return new Response("ยังไม่ได้ใส่ GOOGLE_CLIENT_ID ในไฟล์ .env.local", {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const redirectUri = `${new URL(request.url).origin}/api/google/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/drive.file",
    access_type: "offline",
    prompt: "consent",
  });

  return Response.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    302
  );
}