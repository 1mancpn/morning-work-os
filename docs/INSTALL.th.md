# วิธีติดตั้ง Morning

> English: [INSTALL.md](INSTALL.md)

ติดตั้งได้ 2 แบบ

| | แบบเครื่องตัวเอง (`pnpm dev`) | แบบขึ้นเซิร์ฟเวอร์ (Docker) |
|---|---|---|
| เหมาะกับ | ลองเล่น พัฒนาต่อ | ใช้งานจริงทั้งทีม |
| แอปรันที่ | เครื่องเรา | ในคอนเทนเนอร์ |
| ฐานข้อมูล | `docker-compose.dev.yml` หรือ Postgres ที่มีอยู่แล้ว | Postgres ที่มากับ `docker-compose.yml` |
| ใช้เวลา | ราว 10 นาที | ราว 20 นาที ไม่รวมตั้งโดเมนกับ HTTPS |

## 1. ของที่ต้องมี

- **Node.js 22** กับ **pnpm 10** สั่ง `corepack enable` ครั้งเดียว pnpm ก็มากับ Node เลย
- **PostgreSQL 16** แบบ **2 ฐานข้อมูล** คือฐานหลัก กับฐานของโมดูลฝึกงาน ไฟล์ Docker สร้างให้ทั้งสองอันอัตโนมัติ
- **Redis 7** ใช้กับหน้าคอนเทนต์และโพสต์ Facebook มีในไฟล์ Docker แล้วเช่นกัน
- **โดเมน Google Workspace** ระบบล็อกอินด้วย Google อย่างเดียว และรับเฉพาะอีเมลของโดเมนที่ตั้งไว้ อีเมล `@gmail.com` ส่วนตัวเข้าไม่ได้
- Docker พร้อม Compose ถ้าจะใช้แบบ Docker หรือใช้ฐานข้อมูลจำลองบนเครื่อง

## 2. สร้างตัวล็อกอิน Google

1. เข้า [Google Cloud Console](https://console.cloud.google.com/) แล้วสร้างหรือเลือกโปรเจกต์
2. **APIs & Services → OAuth consent screen** เลือก **Internal** (ให้เฉพาะคนในองค์กรเข้า)
3. **APIs & Services → Credentials → Create credentials → OAuth client ID → Web application**
4. ใส่ **Authorized redirect URIs**
   - `http://localhost:3000/api/auth/callback/google` (เครื่องตัวเอง)
   - `https://<โดเมนของคุณ>/api/auth/callback/google` (เซิร์ฟเวอร์)
5. คัดลอก Client ID กับ Secret ไปใส่ `AUTH_GOOGLE_ID` และ `AUTH_GOOGLE_SECRET`

## 3. ติดตั้งบนเครื่องตัวเอง

```bash
git clone <ลิงก์-repo> morning && cd morning
corepack enable
pnpm install

# เปิด Postgres + Redis ด้วย Docker (ข้ามได้ถ้ามีอยู่แล้ว)
docker compose -f docker-compose.dev.yml up -d

cp .env.example .env
```

กรอก `.env` ถ้าใช้ฐานข้อมูลจาก `docker-compose.dev.yml` ใส่แบบนี้

```bash
DATABASE_URL=postgresql://morning:morning@localhost:5432/morning
INTERN_DATABASE_URL=postgresql://morning:morning@localhost:5432/morning_intern
REDIS_URL=redis://localhost:6379
AUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN=your-domain.example
AUTH_GOOGLE_ID=...            # จากข้อ 2
AUTH_GOOGLE_SECRET=...
AUTH_SECRET=...               # สร้างด้วย: openssl rand -base64 32
NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=...   # openssl rand -base64 32
CRON_SECRET=...               # openssl rand -base64 32
```

ใช้ Postgres ของตัวเอง ให้สร้างฐานว่าง 2 อันก่อน เช่น `createdb morning && createdb morning_intern`

จากนั้นสร้างตารางแล้วเปิดแอป

```bash
pnpm db:setup   # สร้าง Prisma client ทั้งสองชุด รัน migration และสร้างตารางฝึกงาน
pnpm dev        # เปิด http://localhost:3000
```

## 4. ตั้งตัวเองเป็นแอดมินคนแรก

คนแรกที่ล็อกอินจะมีสถานะ `PENDING` (รออนุมัติ) ให้ล็อกอินหนึ่งครั้ง แล้วอัปเดตในฐานข้อมูล

```bash
docker compose -f docker-compose.dev.yml exec db \
  psql -U morning -d morning -c "UPDATE \"User\" SET role='ADMIN', status='APPROVED', active=true WHERE email='you@your-domain.example';"
```

ออกจากระบบแล้วเข้าใหม่ หลังจากนี้อนุมัติคนใหม่ได้ที่ **Admin → Approvals** (`/admin/approvals`)

## 5. ข้อมูลตัวอย่าง (ไม่บังคับ)

ใส่คนและงานสมมติให้ลองกดดูได้ สคริปต์จะไม่ยอมรัน ถ้าไม่ได้ตั้ง `DEMO_MODE=1` **และ** ชื่อฐานข้อมูลไม่มีคำว่า `demo` จึงไปทับฐานจริงไม่ได้

```bash
createdb morning_demo     # หรือ docker compose -f docker-compose.dev.yml exec db createdb -U morning morning_demo
DATABASE_URL=postgresql://morning:morning@localhost:5432/morning_demo pnpm db:migrate
DEMO_MODE=1 DATABASE_URL=postgresql://morning:morning@localhost:5432/morning_demo pnpm db:seed:demo
```

## 6. ขึ้นเซิร์ฟเวอร์ด้วย Docker

```bash
git clone <ลิงก์-repo> /opt/morning && cd /opt/morning
cp .env.example .env
```

กรอกกลุ่ม **Required** ใน `.env` ให้ครบ และเพิ่ม

```bash
POSTGRES_PASSWORD=<รหัสยาวๆ สุ่มขึ้นมา>
DATABASE_URL=postgresql://morning:<POSTGRES_PASSWORD>@db:5432/morning
INTERN_DATABASE_URL=postgresql://morning:<POSTGRES_PASSWORD>@db:5432/morning_intern
REDIS_URL=redis://redis:6379
AUTH_URL=https://<โดเมนของคุณ>
NEXT_PUBLIC_APP_URL=https://<โดเมนของคุณ>
```

เปิดระบบ

```bash
docker compose up -d --build
docker compose logs -f app       # รอจนขึ้น "Ready"
```

- เปิดครั้งแรก Postgres จะสร้างฐานข้อมูลให้ทั้ง 2 อัน (ดู `docker/postgres-init/`) และแอปรัน migration ฐานหลักเอง
- ตารางฝึกงานต้องสั่งสร้างหนึ่งครั้ง (และสั่งใหม่เมื่อ `prisma/intern-schema.prisma` เปลี่ยน)

  ```bash
  docker compose exec app ./node_modules/.bin/prisma db push --skip-generate --schema=./prisma/intern-schema.prisma
  ```

- ถ้า volume ของ Postgres มีอยู่ก่อนแล้ว ให้สร้างฐานฝึกงานเอง `docker compose exec db createdb -U morning morning_intern`
- แอปเปิดแค่ `127.0.0.1:3000` ต้องมีตัวกลางทำ HTTPS ข้างหน้า เช่น Caddy

  ```
  morning.your-domain.example {
    reverse_proxy 127.0.0.1:3000
  }
  ```

- ตั้งแอดมินคนแรกเหมือนข้อ 4 ด้วย `docker compose exec db psql -U morning -d morning -c "..."`

## 7. งานตั้งเวลา (แจ้งเตือน สรุปรายวัน)

การแจ้งเตือนและสรุปต่างๆ เป็นลิงก์ใต้ `/api/cron/*` จะไม่ทำงานจนกว่าจะตั้งตัวเรียกตามเวลา ใช้ [`crontab.example`](crontab.example) คู่กับ [`scripts/cron-call.sh`](../scripts/cron-call.sh) ซึ่งเก็บ `CRON_SECRET` ไว้นอก crontab

```bash
sudo install -m 600 /dev/null /etc/morning-cron.env
sudoedit /etc/morning-cron.env      # MORNING_URL=https://<โดเมน>  CRON_SECRET=<ค่าเดียวกับใน .env>
crontab -e                          # วางบรรทัดที่ต้องการจาก docs/crontab.example
```

เวลาในตัวอย่างเป็น UTC (เวลาไทย = UTC + 7) ปรับได้ตามทีม

## 8. อัปเดตเวอร์ชัน

```bash
git pull
docker compose up -d --build        # migration ฐานหลักรันเองตอนเปิด
# เฉพาะเมื่อ prisma/intern-schema.prisma เปลี่ยน:
docker compose exec app ./node_modules/.bin/prisma db push --skip-generate --schema=./prisma/intern-schema.prisma
```

ค่า `NEXT_PUBLIC_*` ถูกฝังตอน build เปลี่ยนแล้วต้อง build ใหม่

## 9. คำสั่งที่ใช้บ่อย

| คำสั่ง | ทำอะไร |
|---|---|
| `pnpm dev` | เปิดบนเครื่องที่ http://localhost:3000 |
| `pnpm build` / `pnpm start` | build สำหรับใช้งานจริง / รันตัวที่ build แล้ว |
| `pnpm db:setup` | รวม `db:generate` + `db:migrate` + `db:push:intern` ในคำสั่งเดียว |
| `pnpm db:generate` | สร้าง Prisma client ทั้งสองชุด (หลังแก้ schema) |
| `pnpm db:migrate` | รัน migration ฐานหลัก |
| `pnpm db:migrate:dev` | สร้าง migration ใหม่หลังแก้ `prisma/schema.prisma` |
| `pnpm db:push:intern` | สร้างหรืออัปเดตตารางฝึกงาน |
| `pnpm db:seed:demo` | ใส่ข้อมูลสมมติในฐานที่ชื่อมี `demo` |
| `pnpm check` | ตรวจ type + lint (รันก่อนส่งโค้ด) |

## 10. เจอปัญหา

| อาการ | วิธีแก้ |
|---|---|
| Google ขึ้น "access blocked" หรือเด้งกลับหน้า `/login` | ใช้อีเมลในโดเมน `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN` (Gmail ส่วนตัวเข้าไม่ได้) และเช็ก redirect URI ในข้อ 2 |
| ค้างอยู่หน้า `/onboarding` | บัญชียังเป็น `PENDING` ทำข้อ 4 หรือให้แอดมินอนุมัติ |
| Prisma ฟ้อง `Environment variable not found: DATABASE_URL` | Prisma อ่านไฟล์ `.env` เท่านั้น ไม่อ่าน `.env.local` |
| หน้า `/internship` ฟ้องว่าไม่มีตาราง | รัน `pnpm db:push:intern` (หรือคำสั่ง Docker ในข้อ 6) |
| หน้าคอนเทนต์ / Facebook เปิดไม่ขึ้น | ต่อ Redis ไม่ได้ เช็ก `REDIS_URL` |
| ขึ้น "Failed to find Server Action" หลังอัปเดต | ห้ามเปลี่ยน `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` ระหว่างอัปเดต |
| เปลี่ยนค่า `NEXT_PUBLIC_*` แล้วไม่เห็นผล | build ใหม่ `docker compose up -d --build` |
