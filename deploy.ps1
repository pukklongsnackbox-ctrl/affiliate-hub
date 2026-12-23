# Affiliate Hub - deploy.ps1
# วิธีใช้ (ในโฟลเดอร์ affiliate-hub):  .\deploy.ps1            หรือ  .\deploy.ps1 "ข้อความที่อยากจดไว้"
# ทำให้ครั้งเดียว: ตรวจ build -> git add -> git commit -> git push

param([string]$Message = "")

$ErrorActionPreference = "Stop"

if (-not (Test-Path "package.json")) {
  Write-Host "ERROR: ต้องรันในโฟลเดอร์ affiliate-hub (ที่มี package.json)" -ForegroundColor Red
  exit 1
}

# กันเผลออัปโหลดไฟล์รหัสลับ
$tracked = git ls-files .env.local
if ($tracked) {
  Write-Host "ERROR: .env.local ถูก git ติดตามอยู่ หยุดก่อน ห้ามอัปโหลด บอกผู้ช่วยให้ช่วยแก้" -ForegroundColor Red
  exit 1
}

Write-Host "1/3 ตรวจ build..." -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) {
  Write-Host "build ไม่ผ่าน จึงยังไม่อัปโหลด ส่งข้อความ error ให้ผู้ช่วยดูได้เลย" -ForegroundColor Red
  exit 1
}

if (-not $Message) { $Message = "update " + (Get-Date -Format "yyyy-MM-dd HH:mm") }

Write-Host "2/3 บันทึกการเปลี่ยนแปลง..." -ForegroundColor Cyan
git add .
git commit -m $Message
if ($LASTEXITCODE -ne 0) {
  Write-Host "ไม่มีอะไรเปลี่ยนแปลงให้บันทึก (หรือ commit ไม่สำเร็จ)" -ForegroundColor Yellow
}

Write-Host "3/3 อัปโหลดขึ้น GitHub..." -ForegroundColor Cyan
git push
if ($LASTEXITCODE -ne 0) {
  Write-Host "push ไม่สำเร็จ ดูข้อความด้านบน" -ForegroundColor Red
  exit 1
}

Write-Host "เสร็จแล้ว Vercel จะเริ่ม deploy เองอัตโนมัติ รอสักครู่แล้วรีเฟรชเว็บ" -ForegroundColor Green
