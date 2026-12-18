// แปลงจำนวนเงินเป็นข้อความภาษาไทย เช่น 1234.50 -> "หนึ่งพันสองร้อยสามสิบสี่บาทห้าสิบสตางค์"
// รองรับ เอ็ด / ยี่สิบ / สิบ / ล้าน (และ ล้านล้าน ผ่าน recursion). ไม่พึ่ง npm.

const NUM = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
const UNIT = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];

// อ่านเลขกลุ่มไม่เกิน 6 หลัก (ไม่มีศูนย์นำหน้า)
function readChunk(s: string): string {
  const len = s.length;
  let res = "";
  for (let i = 0; i < len; i++) {
    const d = +s[i];
    const pos = len - 1 - i; // 0=หน่วย .. 5=แสน
    if (d === 0) continue;
    if (pos === 0 && d === 1 && len > 1) res += "เอ็ด";
    else if (pos === 1 && d === 1) res += "สิบ";
    else if (pos === 1 && d === 2) res += "ยี่สิบ";
    else res += NUM[d] + UNIT[pos];
  }
  return res;
}

function readInt(input: string): string {
  const s = input.replace(/^0+/, "");
  if (!s) return "ศูนย์";
  if (s.length > 6) {
    const head = s.slice(0, -6);
    const tail = s.slice(-6).replace(/^0+/, "");
    return readInt(head) + "ล้าน" + (tail ? readChunk(tail) : "");
  }
  return readChunk(s);
}

export function bahtText(amount: number | string): string {
  let n = Number(amount);
  if (!isFinite(n)) n = 0;
  const neg = n < 0;
  n = Math.abs(n);
  const totalSatang = Math.round(n * 100);
  const baht = Math.floor(totalSatang / 100);
  const satang = totalSatang % 100;

  if (baht === 0 && satang === 0) return "ศูนย์บาทถ้วน";

  let txt = "";
  if (baht > 0) txt += readInt(String(baht)) + "บาท";
  txt += satang > 0 ? readInt(String(satang)) + "สตางค์" : "ถ้วน";
  return (neg ? "ลบ" : "") + txt;
}
