// ตรวจว่า request มาจากเครือข่ายออฟฟิศไหม (anti-spoof ชั้น IP)
// ใช้เฉพาะฝั่ง server เท่านั้น — อ่าน OFFICE_IPS จาก env (คั่นด้วย comma)
// ตั้งค่าใน .env เช่น: OFFICE_IPS="203.0.113.5,203.0.113.6"
// (module นี้ใช้ฝั่ง server เท่านั้น — อย่า import เข้า client component)

export function officeIps(): string[] {
  return (process.env.OFFICE_IPS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

// true = อยู่บนเน็ตออฟฟิศ, false = ไม่ใช่, null = ยังไม่ได้ตั้งค่า OFFICE_IPS (ไม่ตัดสิน)
export function isOfficeIp(ip: string | null | undefined): boolean | null {
  const list = officeIps();
  if (list.length === 0) return null;
  if (!ip) return false;
  return list.includes(ip);
}

// ดึง IP จริงของ client จาก headers (อยู่หลัง Caddy → X-Forwarded-For)
export function clientIpFromHeaders(h: Headers): string | null {
  const xff = h.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim() || null;
  return h.get("x-real-ip");
}
