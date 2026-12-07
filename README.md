# Forno - Full-Stack Pizza Delivery Platform

React 19 + Vite frontend with Express 5 + MongoDB backend, integrated with Razorpay payments.

The whole app — frontend, API and media — is deployed on **Vercel**:
the Vite build is served as static files and the Express app runs as a single
serverless function at `/api`. Data lives in **MongoDB Atlas** (free M0) and
admin image uploads go to **Cloudinary**.

---

## Project Structure

```
forno/
├── api/                # Vercel Function entrypoint (thin wrapper + esbuild bundle)
├── frontend/           # React 19 + Vite + TailwindCSS + TypeScript
├── backend/            # Express 5 + MongoDB + Mongoose + Razorpay
├── vercel.json         # Build, rewrites, cron, function settings
└── package.json        # npm workspaces (backend + frontend)
```

---

## Quick Start

### 1. Install dependencies (from the repo root)

```bash
npm install          # installs both workspaces
```

### 2. Backend Setup

```bash
cd backend
cp .env.example .env
# Edit .env with your credentials (see below)
npm run dev          # starts on http://localhost:5000
```

**On first run, seed the database:**
```bash
npm run seed
```

You can skip this on deploy: the API auto-seeds an empty database on its first
request.

This creates:
- 30 preset pizzas with images
- 22 ingredients (bases, sauces, cheeses, veggies)
- 1 admin account: `admin@forno.com` / `Admin@123`

### 3. Frontend Setup

```bash
npm run dev          # from the repo root, starts on http://localhost:5173
```

The Vite dev server proxies `/api/*` requests to `http://localhost:5000`.

Open **http://localhost:5173** in your browser.

---

## Environment Variables (backend/.env)

On Vercel these live in **Project → Settings → Environment Variables**; locally
put them in `backend/.env`.

| Variable | Required | Description |
|---|---|---|
| `MONGO_URI` | ✅ | MongoDB Atlas connection string |
| `JWT_USER_SECRET` | ✅ | Secret for user JWT tokens (32+ chars) |
| `JWT_ADMIN_SECRET` | ✅ | Secret for admin JWT tokens (32+ chars) |
| `RAZORPAY_KEY_ID` | ❌ | Razorpay Key ID (orders work in demo mode without it) |
| `RAZORPAY_KEY_SECRET` | ❌ | Razorpay Key Secret |
| `GOOGLE_CLIENT_ID` | ❌ | Google OAuth client ID — must match the frontend's `VITE_GOOGLE_CLIENT_ID` |
| `CLOUDINARY_CLOUD_NAME` | ❌ | Cloudinary cloud name (image hosting) |
| `CLOUDINARY_API_KEY` | ❌ | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | ❌ | Cloudinary API secret (used only to sign uploads) |
| `CRON_SECRET` | ❌ | Shared secret for `/api/cron/low-stock` (Vercel Cron sends it) |
| `PORT` | ❌ | API port (default: 5000) |
| `NODE_ENV` | ❌ | `development` or `production` (default: development) |
| `SKIP_EMAIL_VERIFICATION` | ❌ | `true` skips email verification on register (default in dev) |
| `CLIENT_URL` | ❌ | Comma-separated allowed CORS origins |
| `IMAGES_DIR` | ❌ | Absolute path to the images folder if it isn't in the repo |
| `SMTP_*` | ❌ | SMTP settings (only needed when email verification is ON) |

Without Cloudinary the API still works: admin uploads fall back to storing the
image bytes in MongoDB (fine for local development, not for production).

### MongoDB Atlas Setup

1. Go to [MongoDB Atlas](https://cloud.mongodb.com)
2. Create a free **M0** cluster
3. Add `0.0.0.0/0` under **Network Access** — required because Vercel Functions
   use changing egress IPs
4. Create a database user under **Database Access**
5. Get the connection string, make sure it ends with `/forno?retryWrites=true&w=majority`,
   and set it as `MONGO_URI`

### Cloudinary Setup

1. Sign up at [Cloudinary](https://cloudinary.com/users/register/free)
2. Copy **Cloud name**, **API Key** and **API Secret** from the Dashboard
3. Set them as `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`

### Razorpay Setup

1. Sign up at [Razorpay Dashboard](https://dashboard.razorpay.com)
2. Use **Test Mode** for development
3. Copy **Key ID** and **Key Secret** from Settings → API Keys

---

## Features

### User-facing
- **Menu** — Browse preset pizzas with filters (veg/non-veg/spicy/bestseller)
- **Custom Builder** — Build pizzas step-by-step (base → sauce → cheese → veggies)
- **Cart** — Stored in browser localStorage
- **Checkout** — Razorpay payment widget (test mode ready)
- **Order Tracking** — Real-time status (Received → Kitchen → Delivery → Done)
- **Orders History** — View all past orders

### Admin Panel (`/admin/login`)
- **Dashboard** — Live stats (orders, pending, low-stock)
- **Inventory** — Adjust stock levels, set alert thresholds
- **Orders** — View all orders, update status
- **Analytics** — Charts for orders, revenue, popular pizzas

---

## Demo Credentials

| Role | Email | Password |
|---|---|---|
| Admin | admin@forno.com | Admin@123 |
| User | Register via `/register` | your choice |

> **Note:** In development mode (`NODE_ENV=development`), users are auto-verified on registration — no email required.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, TypeScript 6, TailwindCSS 3 |
| Animations | Framer Motion 12 |
| Charts | Recharts 3 |
| Icons | Lucide React |
| Routing | React Router 7 |
| Backend | Node.js, Express 5, TypeScript |
| Database | MongoDB Atlas (M0) + Mongoose 9 |
| Media | Cloudinary (signed direct uploads) |
| Hosting | Vercel — static frontend + one bundled serverless API function |
| Auth | JWT (separate user/admin secrets), bcryptjs, Google Identity |
| Payments | Razorpay |
| Security | Helmet, express-rate-limit, express-mongo-sanitize, bcryptjs |
| Logging | Pino + pino-http |

---

## Production Deployment (Vercel)

Everything is deployed as one Vercel project linked to this repo:

| Piece | How it runs |
|---|---|
| Frontend | `npm run build --workspace frontend` → `frontend/dist` static files |
| API | `backend/src/serverless.ts` bundled by esbuild into `api/handler.mjs` (one function) |
| Routing | `vercel.json` rewrites `/api/*` to the function and everything else to `index.html` |
| Cron | Vercel Cron hits `/api/cron/low-stock` daily at 03:00 UTC |
| Database | MongoDB Atlas M0 via `MONGO_URI` |
| Images | Cloudinary CDN; seeds are static files in `frontend/public/images` |

```bash
npm run build                          # verify the frontend builds
node backend/build-serverless.mjs      # verify the API bundle builds
vercel deploy --prod                   # deploy (or just push to main)
```

Notes:

- Vercel Functions are serverless, so the first request after idle pays a cold
  start (~0.5–1.5 s). The Mongo connection is cached per instance.
- `/api/healthz` reports the app and database state — use it to check a deploy.
- If Mongo rejects connections with `tlsv1 alert internal error`, the client IP
  is not on the Atlas Network Access list (add `0.0.0.0/0`).

---

## API Reference

All endpoints prefixed with `/api`

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | Register new user |
| POST | `/auth/login` | User login → returns JWT |
| POST | `/auth/admin/login` | Admin login → returns JWT |
| GET | `/auth/verify-email/:token` | Verify email address |
| POST | `/auth/forgot-password` | Send password reset email |
| POST | `/auth/reset-password/:token` | Reset password |

### Pizzas
| Method | Endpoint | Description |
|---|---|---|
| GET | `/pizzas` | List all pizzas |
| GET | `/pizzas/ingredients` | List all ingredients (for custom builder) |

### Orders (User, requires Bearer token)
| Method | Endpoint | Description |
|---|---|---|
| POST | `/orders` | Create order from cart |
| POST | `/orders/:id/payment` | Initiate Razorpay payment |
| POST | `/orders/:id/verify-payment` | Verify payment signature |
| GET | `/orders/my-orders` | Get current user's orders |
| GET | `/orders/:id/status` | Get order status |

### Admin (requires Admin Bearer token)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/orders` | List all orders (paginated) |
| PATCH | `/admin/orders/:id/status` | Update order status |
| GET | `/admin/inventory` | List all ingredients |
| PATCH | `/admin/inventory/:id` | Adjust stock (set/increment/decrement) |
| PATCH | `/admin/inventory/:id/threshold` | Update low-stock alert threshold |
