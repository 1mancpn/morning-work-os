// พิกัดที่อนุญาตให้เช็คอิน ONSITE ได้ — ต้องอยู่ในรัศมี OFFICE_RADIUS_M
// ของจุดใดจุดหนึ่ง (ใช้ทั้งฝั่ง client เพื่อ UX และฝั่ง server เพื่อ enforce จริง)
export type OfficeLocation = { name: string; lat: number; lng: number };

// ตั้งค่าผ่าน env NEXT_PUBLIC_OFFICE_LOCATIONS เป็น JSON เช่น
//   [{"name":"สำนักงานใหญ่","lat":13.7563,"lng":100.5018}]
// ถ้าไม่ตั้ง จะใช้จุดตัวอย่าง (ใจกลางกรุงเทพฯ) — ควรแก้ก่อนใช้งานจริง
const EXAMPLE_OFFICE: OfficeLocation = { name: "สำนักงาน (ตัวอย่าง)", lat: 13.7563, lng: 100.5018 };

function loadOffices(): OfficeLocation[] {
  try {
    const raw = JSON.parse(process.env.NEXT_PUBLIC_OFFICE_LOCATIONS || "[]");
    const list = Array.isArray(raw)
      ? raw.filter((o): o is OfficeLocation => o && typeof o.name === "string" && Number.isFinite(o.lat) && Number.isFinite(o.lng))
      : [];
    return list.length ? list : [EXAMPLE_OFFICE];
  } catch {
    return [EXAMPLE_OFFICE];
  }
}

export const OFFICE_LOCATIONS: OfficeLocation[] = loadOffices();

// รัศมีที่ยอมรับ (เมตร) — ค่าเริ่มต้น 5 กม. ตั้งได้ด้วย NEXT_PUBLIC_OFFICE_RADIUS_M
export const OFFICE_RADIUS_M = Number(process.env.NEXT_PUBLIC_OFFICE_RADIUS_M) || 5000;

// ระยะทางระหว่างสองพิกัดเป็นเมตร (haversine)
export function distanceMeters(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const R = 6371000; // รัศมีโลก (เมตร)
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const lat1 = toRad(aLat);
  const lat2 = toRad(bLat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export type NearestOffice = {
  office: OfficeLocation;
  distance: number; // เมตร
  within: boolean;
};

// หาออฟฟิศที่ใกล้ที่สุด + อยู่ในรัศมีไหม
export function nearestOffice(lat: number, lng: number): NearestOffice {
  let best: NearestOffice | null = null;
  for (const office of OFFICE_LOCATIONS) {
    const distance = distanceMeters(lat, lng, office.lat, office.lng);
    if (!best || distance < best.distance) {
      best = { office, distance, within: distance <= OFFICE_RADIUS_M };
    }
  }
  // OFFICE_LOCATIONS ไม่เคยว่าง แต่กัน type ไว้
  return best ?? {
    office: OFFICE_LOCATIONS[0],
    distance: Infinity,
    within: false,
  };
}

// แสดงระยะแบบอ่านง่าย: < 1 กม. โชว์เป็นเมตร, อื่นๆ เป็น กม.
export function formatDistance(m: number): string {
  if (!isFinite(m)) return "—";
  return m < 1000 ? `${Math.round(m)} ม.` : `${(m / 1000).toFixed(1)} กม.`;
}
