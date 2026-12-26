# The public Villa Serena demo

How to put the demo online and keep it tidy. The general steps are in [DEPLOY.md](DEPLOY.md) and payments in [PAYMENTS.md](PAYMENTS.md); this page lists only what's different for the demo.

Never turn `DEMO_MODE` on for a real client: anyone can sign in as the owner.

## What demo mode does

- Shows a banner on every page saying the resort isn't real, and notes where people type details or pay.
- Adds one-click sign-in as the owner or front desk, and locks settings, team and photos.
- Never sends email, even if `RESEND_API_KEY` is set.
- Refuses to run with live payment keys, so no real money can be taken.
- Stays out of search engines and hides the map link, because the address is made up.

## Settings in Vercel

| Variable | Value |
|---|---|
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | set by the Neon integration |
| `BETTER_AUTH_SECRET` | 32 or more random characters |
| `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL` | the site's address |
| `DEMO_MODE` | `true` |
| `PAYMENT_PROVIDER` | `none`, then `paymongo` with **test** keys |
| `RESEND_API_KEY`, `BLOB_READ_WRITE_TOKEN`, `INNGEST_*`, `SEED_*` | leave unset |

Leave the `SEED_*` passwords unset here and on GitHub: one-click sign-in uses the built-in demo passwords.

Vercel's free plan is for personal, non-commercial use.

## The nightly reset

[`.github/workflows/reset-demo.yml`](../.github/workflows/reset-demo.yml) puts the sample data back at about 3:17 AM Manila time. GitHub can start it some minutes late. It also loads the data the first time.

**Set it up once:** on GitHub, open **Settings → Secrets and variables → Actions → New repository secret**. Name it `DEMO_DATABASE_URL` and paste the demo's **direct** Neon address (the value of `DATABASE_URL_UNPOOLED`). Never use a client's database.

**Run it by hand:** **Actions → Reset demo → Run workflow**.

Good to know:

- It runs only from the `main` branch.
- The whole reset is one transaction. If it fails, the site keeps the data it had.
- It refuses a database whose business name or staff accounts aren't the demo's.
- Everyone is signed out, and bookings made by visitors are gone.
- GitHub pauses scheduled jobs after 60 days without activity in the repository. Turn it back on from the same Actions page.
