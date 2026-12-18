# Facebook auto-post (โพสต์ขึ้นเพจอัตโนมัติจาก /content)

โมดูล `/content` โพสต์คอนเทนต์ขึ้น **Facebook Page** ได้ทั้งแบบกดโพสต์เลยและตั้งเวลาล่วงหน้า
(โพสต์เข้าโปรไฟล์ส่วนตัว/กลุ่ม ทำอัตโนมัติไม่ได้ — Facebook ปิด API ไปแล้ว; กลุ่มใช้ “ตัวช่วยแชร์มือ”)

## ส่วนที่ต้องตั้งค่าครั้งเดียว (ฝั่ง Facebook)

1. ไปที่ https://developers.facebook.com → **My Apps → Create App**
   - Use case: **Other** → ประเภท **Business**
2. ในแอป เพิ่ม product **Facebook Login for Business** (หรือ Facebook Login)
   - **Valid OAuth Redirect URIs** ใส่:
     `https://your-domain.example/api/integrations/facebook/callback`
3. คัดลอก **App ID** และ **App Secret** (Settings → Basic)
4. Permissions ที่ใช้: `pages_show_list`, `pages_manage_posts`, `pages_read_engagement`
   - **ช่วงทดสอบ**: ใช้ได้ทันทีกับเพจที่บัญชีคุณเป็นแอดมิน โดยไม่ต้องผ่าน App Review
     (เพิ่มตัวเองเป็น Tester ใน App Roles)
   - **ใช้งานจริงกับทุกเพจ/ทุกคน**: ต้องส่ง **App Review** ขอ permission ทั้งสามตัว และทำ Business Verification

## ตั้งค่าฝั่งระบบ (.env.production)

```env
FB_APP_ID=xxxxxxxxxxxxxxx
FB_APP_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
# ไม่บังคับ — เวอร์ชัน Graph API (ดีฟอลต์ v21.0)
# FB_GRAPH_VERSION=v21.0
```

redirect URI อิงจาก `NEXTAUTH_URL`/`APP_URL` (ดีฟอลต์ `https://your-domain.example`)
แล้ว `docker compose up -d --build` (migrate จะรันให้อัตโนมัติตอนคอนเทนเนอร์ขึ้น)

## วิธีใช้งาน

1. **เชื่อมเพจ** — หน้า *เพจ & ช่องทาง* → ที่ช่องทาง Facebook กด **เชื่อม Facebook** → ล็อกอิน →
   เลือกเพจ → ระบบเก็บ Page token (เข้ารหัส AES-GCM) ไว้กับช่องทางนั้น
2. **โพสต์** — เปิดการ์ดคอนเทนต์ (ที่ช่องทางเป็น Facebook) → การ์ด **โพสต์ Facebook อัตโนมัติ**
   - เขียน **แคปชัน** (ถ้าเว้นว่างใช้หัวข้อ); รูปดึงจากไฟล์ดราฟต์ล่าสุด/ไฟล์แนบอัตโนมัติ
   - **โพสต์เลย** = โพสต์ทันที
   - **ตั้งเวลาโพสต์** = ตั้งสถานะ `ตั้งเวลา` + เวลา → cron `publish-facebook` (ทุก 10 นาที) จะโพสต์ให้เมื่อถึงเวลา
3. **แชร์เข้ากลุ่ม** — ตั้งรายการกลุ่มที่ปุ่ม *กลุ่มที่จะแชร์* (ช่องทาง) → หลังโพสต์ขึ้นเพจ การ์ดจะมีปุ่ม
   คัดลอกแคปชัน+ลิงก์ แล้วเปิดกลุ่มให้แปะเอง (เพราะ API โพสต์เข้ากลุ่มถูกปิดตั้งแต่ 2024)

## เกร็ดเทคนิค

- รูปอัปโหลดเข้า Graph API แบบ multipart ตรงจากดิสก์ (`/app/uploads/content-files/...`)
  ไม่ต้องเปิด public URL ของไฟล์ — ไฟล์ยังอยู่หลัง auth
- Page token ที่ได้จาก long-lived user token แทบไม่หมดอายุ (จนกว่าจะถอนสิทธิ์/เปลี่ยนรหัส)
  ถ้าโพสต์เริ่มล้มเหลวเพราะ token หมดอายุ → กด **เชื่อม Facebook** ใหม่
- โพสต์ล้มเหลว: ระบบหยุด auto-retry และโชว์ error บนการ์ด ให้แก้แล้วตั้งเวลาใหม่
- ไฟล์ที่เกี่ยวข้อง: `src/lib/integrations/facebook.ts`, `src/lib/content-publish.ts`,
  `src/lib/actions/content-social.ts`, `src/app/api/integrations/facebook/*`,
  `src/app/api/cron/publish-facebook/route.ts`, `src/components/content/{facebook-connect,publish-panel}.tsx`
- host crontab: `*/10 * * * * morning-cron publish-facebook` (เพิ่มไว้แล้ว)
