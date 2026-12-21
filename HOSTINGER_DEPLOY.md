# Deploying Whimsy Nails on Hostinger

This repository is ready for **Hostinger Node.js Web Hosting (hPanel)** and **Hostinger VPS (Ubuntu + PM2 + Nginx)**.

---

## 1. Hostinger hPanel Node.js Hosting Settings
When importing the repository into **hPanel → Websites → Add Website → Node.js Web App**:

| Field | Value |
| --- | --- |
| **Node.js version** | `20.x` or `22.x` |
| **Build command** | `npm run build` |
| **Start command** | `npm start` *(runs `node dist/server.mjs`)* |
| **Entry file** *(if asked)* | `dist/server.mjs` |
| **Output directory** *(if asked)* | `dist` |

---

## 2. Required Environment Variables
Set these in Hostinger's **Environment variables** screen (or `.env` on a VPS):

| Key | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | `3000` |
| `ADMIN_EMAILS` | `kumkumverma0106@gmail.com` |
| `SQL_HOST` | PostgreSQL host (e.g. from Neon, Supabase, or VPS Postgres) |
| `SQL_PORT` | `5432` |
| `SQL_SSL` | `true` for Neon/Supabase/cloud Postgres, `false` for local VPS Postgres |
| `SQL_DB_NAME` | PostgreSQL database name |
| `SQL_USER` | PostgreSQL username |
| `SQL_PASSWORD` | PostgreSQL password |
| `SQL_ADMIN_USER` | Same as `SQL_USER` *(used only by `npm run db:push`)* |
| `SQL_ADMIN_PASSWORD` | Same as `SQL_PASSWORD` |

**Optional rows (click `×` in Hostinger if not using yet):**
- `RAZORPAY_KEY_ID` & `RAZORPAY_KEY_SECRET` — Leave removed to use built-in Razorpay test checkout mode.
- `GEMINI_API_KEY` — Not used by this application; remove it.
- `APP_URL` — Optional; remove it or set to `https://your-domain.com`.

> **Note:** Hostinger shared hosting does not provide PostgreSQL natively, so create a free PostgreSQL database on **[neon.tech](https://neon.tech)** or **Supabase** (or install PostgreSQL on a Hostinger VPS) and paste its host, database name, user, and password above.

---

## 3. Database Setup (Automatic!)
- On the first request to `/api/catalog`, the server **automatically creates all 9 PostgreSQL tables** (if they don't exist yet) and **seeds** the initial products, nail designs, inventory SKUs, promo codes (`WHIMSY15`, `FIRSTSET200`, `FREESHIP`), and sample orders (`WN-2026-1042`, `WN-2026-1041`).
- If you prefer to create the schema manually first, either:
  - Run `npm run db:push`, **or**
  - Paste `database/schema.sql` into the Neon / Supabase SQL Editor.

---

## 4. Firebase Google Sign-In Setup
In **Firebase Console → Authentication → Settings → Authorized domains**, add your live Hostinger domain (e.g., `whimsynails.com` and `www.whimsynails.com`) so customer and admin Google Sign-In work in production.

---

## 5. Hostinger VPS (Ubuntu + PM2 + Nginx)
```bash
npm install
npm run build
pm2 start ecosystem.config.cjs
pm2 save
```

Reverse proxy `/etc/nginx/sites-available/whimsy-nails`:
```nginx
server {
    listen 80;
    server_name your-domain.com www.your-domain.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```
Then run `sudo certbot --nginx -d your-domain.com -d www.your-domain.com`.
