# Running a local GharKa demo

A self-contained demo with five ready-made accounts, no SMS/OTP needed.
Everything runs against a **local** Postgres — never your production database.

## 1. Local database

Any local Postgres works (Postgres.app, `brew install postgresql@16`, Docker):

```bash
createdb gharka_demo
```

## 2. API (`apps/api`)

Variables set in the shell take precedence over `apps/api/.env`:

```bash
cd apps/api
export DATABASE_URL=postgresql://localhost:5432/gharka_demo
export ENABLE_DEV_LOGIN=true          # demo sign-in without OTP (ignored when NODE_ENV=production)
export CORS_ORIGINS=http://localhost:3000
pnpm db:migrate
pnpm db:seed-demo                     # refuses to run against a non-local database
pnpm dev
```

## 3. Web (`apps/web`)

```bash
cd apps/web
NEXT_PUBLIC_API_URL=http://localhost:3001 NEXT_PUBLIC_ENABLE_DEV_LOGIN=true pnpm dev
```

The login page now shows a **Demo mode** panel:

| Account | Phone | Role |
|---|---|---|
| Rahul Verma | +919000000004 | Buyer |
| Meera Nair | +919000000005 | Buyer |
| Priya Sharma | +919000000002 | Home cook |
| Lakshmi Iyer | +919000000003 | Home cook |
| Anita Rao | +919000000001 | Admin |

The dishes are around Gachibowli, Hyderabad. If your browser's location is
elsewhere, use **Change → "Gachibowli, Hyderabad"** on the feed.

## Suggested demo script

Use two browser windows (e.g. one normal, one incognito) side by side:

1. **Rahul** (buyer): browse the feed → open *Hyderabadi Chicken Biryani* → request 2.
2. **Priya** (cook) gets a live "New order" toast → Orders → **Accept order**.
   Rahul's open order updates instantly.
3. Chat from the order sheet. Messages and the typing indicator are live.
4. Priya: **Mark ready** → Rahul: **I've picked it up** → **Complete**.
5. Priya → **My Kitchen**: hide/show a dish, edit the price, add a new dish with a photo.
6. **Anita** (admin) → Admin: live stats, search users, suspend a cook (their
   session ends immediately and their dishes leave the feed), reactivate.

## Demoing on the deployed site

Demo login is disabled in production. To present on the live site without real
SMS, add test numbers in **Firebase Console → Authentication → Sign-in method →
Phone → Phone numbers for testing** (e.g. `+91 9000000004` / `123456`).

Photos are optional — dishes without one show a placeholder. Uploading photos
needs valid Cloudinary credentials: `CLOUDINARY_CLOUD_NAME` must match the
*Cloud name* on your Cloudinary dashboard (on Render and in `apps/api/.env`).
