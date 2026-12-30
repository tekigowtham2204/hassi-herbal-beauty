# Hassi Herbal Beauty — Tanuku, Andhra Pradesh

Full-stack website, online booking & herbal e-commerce platform, PIN-protected **Owner Desk** admin workspace, SQLite customer database, WhatsApp booking & Cloud API alerts, and complete SEO / AEO / GEO implementation for **Hassi Herbal Beauty** (100% ladies-only herbal beauty salon & Telugu bridal studio in Venkatarayapuram, Tanuku — 534211).

---

## Features

- **Public Storefront (React 19 + Vite + TypeScript)**
  - Responsive homepage, filterable price catalogue (`/services`, `/combos`, `/bridal`), herbal shop (`/shop`), intent-clustered FAQs (`/faq`), and interactive booking/bag drawer.
  - **4 High-Intent Service Landing Pages:** `/bridal-makeup-tanuku`, `/herbal-facials-tanuku`, `/hair-care-spa-tanuku`, `/threading-waxing-tanuku`.
  - **4 Hyper-Local Catchment Pages:** `/areas/tadepalligudem`, `/areas/attili`, `/areas/peravali`, `/areas/velpur-road`.
  - **3 Telugu (`te-IN`) Bilingual Pages** with bidirectional `hreflang`: `/te`, `/te/bridal`, `/te/services`.
- **SQLite Database & Returning-Customer Autofill (`shared/db.js`)**
  - Uses Node 24's built-in `node:sqlite` (`data/hassi.db`, WAL mode, zero extra dependencies).
  - Auto-migrates legacy `data/store.json` on first boot.
  - Stores `salon_config`, `services`, `products`, `customers`, `bookings`, and `orders`.
  - When a returning customer enters their 10-digit mobile number in the Booking or Herbal Shop form, their name and saved Tanuku delivery address auto-fill automatically.
- **WhatsApp Booking & Automated Alerts (`shared/whatsappNotifier.js`)**
  - **Instant `wa.me` slips:** Auto-opens a pre-filled WhatsApp slip after booking/order submission (with fallback button).
  - **Meta WhatsApp Business Cloud API:** Sends background alerts to the owner on every new booking/order (optional customer auto-confirmations via `WHATSAPP_NOTIFY_CUSTOMER=true`).
  - **Two-way WhatsApp Webhook:** `GET/POST /api/webhooks/whatsapp` auto-replies to `BOOK`, `PRICES`, `BRIDAL`, `SHOP`, and `HOURS`.
- **Dedicated Owner Desk (`/owner` & `/admin`)**
  - Isolated full-page workspace protected by a **4–6 digit PIN** (HMAC-signed `HttpOnly` cookie session + rate limiting + `noindex, nofollow`).
  - Views: **Overview**, **Appointments**, **Herbal Shop Orders**, **Regular Customers (CRM & private skin/hair notes)**, **Services & Prices** (inline edit + soft **Hide / Show**), **Herbal Shop Products** (stock toggles + soft **Hide / Show**), and **Offers & Settings**.
- **SEO, AEO & GEO**
  - Server-side semantic HTML snapshot injected inside `<div id="root">` for non-JS search and AI crawlers.
  - Connected `@graph` Schema.org JSON-LD (`BeautySalon`, `WebSite`, `BreadcrumbList`, `ReserveAction`, `Product`, `FAQPage`, `HowTo`).
  - Live auto-generated `/llms.txt` and `/llms-full.txt`, hardened `/robots.txt`, dynamic `/sitemap.xml` (18 URLs with `<lastmod>` and `<image:image>`), and `/site.webmanifest`.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Lucide Icons, custom CSS design system
- **Backend:** Express 5 (ESM) on Node.js 24+
- **Database:** Built-in `node:sqlite` (`data/hassi.db`)
- **Messaging:** `wa.me` deep links + Meta WhatsApp Business Cloud API

---

## Getting Started (Local)

```bash
npm install
npm run build
npm start
```

Open **http://localhost:8080** in your browser.

- **Owner Desk:** `http://localhost:8080/owner` (local default PIN: `1234`)
- For frontend hot reload during development, run `npm run dev` (proxies `/api` to `http://localhost:8080`).

---

## Environment Variables

Copy `.env.example` to `.env` (or configure directly in your hosting dashboard):

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | Prod | — | Set to `production` |
| `PORT` | No | `8080` | Server port |
| `OWNER_PIN` | Prod | `1234` | 4–6 digit PIN to unlock `/owner` |
| `SESSION_SECRET` | Prod | random per boot | Secret for signing owner session cookies |
| `DATABASE_PATH` | No | `data/hassi.db` | Path to SQLite database file (mount persistent storage here) |
| `WHATSAPP_TOKEN` | Optional | — | Meta WhatsApp Cloud API permanent access token |
| `WHATSAPP_PHONE_NUMBER_ID` | Optional | — | Meta WhatsApp Business Phone Number ID |
| `WHATSAPP_OWNER_TO` | Optional | `salonConfig.whatsappNumber` | Owner recipient number (e.g. `918341725726`) |
| `WHATSAPP_API_VERSION` | Optional | `v21.0` | Meta Graph API version |
| `WHATSAPP_BOOKING_TEMPLATE` | Optional | — | Approved Meta template name for new bookings |
| `WHATSAPP_ORDER_TEMPLATE` | Optional | — | Approved Meta template name for new orders |
| `WHATSAPP_TEMPLATE_LANG` | Optional | `en` | Template language code |
| `WHATSAPP_NOTIFY_CUSTOMER` | Optional | `false` | Set `true` to send automatic customer confirmations |
| `WHATSAPP_VERIFY_TOKEN` | Optional | — | Verify token for `GET /api/webhooks/whatsapp` |

---

## Key Endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Health check |
| `GET /api/catalog` | Live salon config, services, products, and FAQs |
| `GET /api/customers/lookup?phone=<10d>` | Safe returning-customer autofill |
| `POST /api/bookings` / `POST /api/orders` | Create booking/order + update CRM + trigger WhatsApp alert |
| `GET/POST /api/webhooks/whatsapp` | Meta WhatsApp two-way booking webhook |
| `POST /api/owner/login` / `logout` | Owner PIN session auth |
| `GET /api/owner/dashboard` | PIN-protected KPIs, bookings, orders, catalog |
| `GET /api/owner/customers` | PIN-protected Customers CRM |
| `GET /robots.txt` / `/sitemap.xml` | Crawler directives & 18-URL XML sitemap |
| `GET /llms.txt` / `/llms-full.txt` | Live machine-readable summaries for AI engines |

---

## Project Structure

```text
├── index.html                  # Base HTML + OG/Twitter/geo meta + SSR/JSON-LD slots
├── server.js                   # Express 5 server, APIs, auth, SEO/AEO/GEO rendering
├── shared/
│   ├── catalogSeed.js          # Default salon config, services, products, 16 FAQs
│   ├── db.js                   # Built-in node:sqlite database & auto-migration
│   └── whatsappNotifier.js     # Meta WhatsApp Cloud API sender & webhook replies
├── public/
│   ├── images/                 # Salon, bridal, and herbal product photography
│   └── site.webmanifest        # PWA manifest
└── src/
    ├── App.tsx                 # Main router & public storefront
    ├── data/                   # Service landing & catchment area configs
    ├── components/             # BookingBagDrawer, BotanicalSilkCanvas, etc.
    ├── pages/
    │   ├── ServiceLandingPage.tsx
    │   ├── AreaLandingPage.tsx
    │   ├── TeluguPage.tsx
    │   └── admin/              # Dedicated PIN-protected Owner Desk workspace
    └── utils/                  # Router, API client, INR/date/WhatsApp helpers
```

---

## Deployment Checklist

1. Set `NODE_ENV=production`, a private `OWNER_PIN`, and a strong `SESSION_SECRET`.
2. Mount a persistent volume at `data/` (or set `DATABASE_PATH`) so `hassi.db` persists across deploys.
3. Add `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, and `WHATSAPP_VERIFY_TOKEN` if using automated WhatsApp alerts/bot.
4. Register `https://<yourdomain>/api/webhooks/whatsapp` in your Meta App Dashboard.
5. Submit `https://<yourdomain>/sitemap.xml` to Google Search Console & Bing Webmaster Tools.
