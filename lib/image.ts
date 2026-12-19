// ย่อรูปที่เลือกจากเครื่องให้เล็ก (กว้างไม่เกิน 480px) แล้วแปลงเป็นข้อความ เก็บในฐานข้อมูลได้เลย
export function resizeImageToDataUrl(file: File, maxSide = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * k);
      canvas.height = Math.round(img.height * k);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        return reject(new Error("แปลงรูปไม่สำเร็จ"));
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("เปิดรูปนี้ไม่ได้ ลองไฟล์ JPG หรือ PNG"));
    };
    img.src = url;
  });
}