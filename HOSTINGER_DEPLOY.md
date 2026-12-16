# Deploying Whimsy Nails on Hostinger

This project is pre-configured to deploy on either **Hostinger Node.js Web Hosting (hPanel)** or a **Hostinger VPS** running Node.js 20+ and PostgreSQL.

---

## 1. Prerequisites
1. **PostgreSQL Database**:
   - On **Hostinger VPS**: Install PostgreSQL locally (`sudo apt install postgresql postgresql-contrib`) or use a managed PostgreSQL provider (Neon / Supabase / Cloud SQL).
   - On **Hostinger Shared / Cloud Node.js Hosting**: Note that Hostinger shared hosting only provides MySQL/MariaDB by default, so connect to a managed PostgreSQL database (such as Neon, Supabase, or PostgreSQL on a Hostinger VPS) and set `SQL_SSL="true"` if required by your provider.
2. **Firebase Authorized Domain**:
   - Open **Firebase Console -> Authentication -> Settings -> Authorized domains** and add your Hostinger domain (for example `whimsynails.com` and `www.whimsynails.com`) so Google Sign-In works in production.

---

## 2. Environment Variables (`.env`)
Copy `.env.example` to `.env` on your Hostinger server (or set the variables inside hPanel -> Environment Variables):

```env
NODE_ENV=production
PORT=3000
APP_URL=https://your-domain.com

SQL_HOST=127.0.0.1
SQL_PORT=5432
SQL_SSL=false
SQL_USER=whimsy_user
SQL_PASSWORD=your_strong_password
SQL_DB_NAME=whimsy_nails
SQL_ADMIN_USER=whimsy_user
SQL_ADMIN_PASSWORD=your_strong_password

RAZORPAY_KEY_ID=rzp_live_or_test_key
RAZORPAY_KEY_SECRET=your_razorpay_secret
ADMIN_EMAILS=kumkumverma0106@gmail.com
```

---

## 3. Build & Database Migration Commands

```bash
# 1. Install dependencies (Node.js 20+ required)
npm install

# 2. Push Drizzle schema to PostgreSQL
npm run db:push

# 3. Build frontend (dist/) and bundled Node server (dist/server.mjs)
npm run build
```

> Seed data (products, nail designs, inventory SKUs, coupons, and sample orders) is inserted automatically and idempotently on the first `/api/catalog` request.

---

## 4A. Option A: Hostinger Managed Node.js Hosting (hPanel)
1. Upload the repository or connect your Git repository in **hPanel -> Websites -> Node.js**.
2. Set **Node version** to `20.x` or `22.x`.
3. Set **Build command** to: `npm install && npm run build`
4. Set **Start command** (or entry file) to: `npm run start:hostinger` (runs `node dist/server.mjs`).
5. Add all `.env` variables in hPanel and run `npm run db:push` once via SSH or terminal before starting.

---

## 4B. Option B: Hostinger VPS (Ubuntu + PM2 + Nginx)
1. Clone the repository to `/var/www/whimsy-nails`, create `.env`, and run:
   ```bash
   npm install
   npm run db:push
   npm run build
   pm2 start ecosystem.config.cjs
   pm2 save
   ```
2. Configure Nginx as a reverse proxy to `http://127.0.0.1:3000`:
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
3. Enable HTTPS with Certbot:
   ```bash
   sudo certbot --nginx -d your-domain.com -d www.your-domain.com
   ```
