# Villa Serena Public Demo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put the resort booking system live as a public demo that respects how many people each place holds, says plainly that it isn't real, and resets itself every night.

**Architecture:** Capacity rules are pure functions in `src/lib/capacity.ts`. `prepareBooking` enforces them for every booking source, and the booking flow uses the same functions to hide places that don't fit. Demo notices and "don't list us" tags appear only when `isDemo()` is true. The nightly reset is a GitHub Actions job running the existing seed, so the app never contains erase code.

**Tech Stack:** Next.js 16, TypeScript strict, Prisma 7, Postgres (Neon), Vitest, GitHub Actions, Vercel, PayMongo test mode. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-26-resort-booking-system-design.md`

## Global Constraints

- `CLAUDE.md` applies: Prisma only in `src/server/data/*`; prices computed only on the server; public availability returns only `{ resourceId, startAt, endAt }`.
- `src/lib/**` stays at 100% coverage.
- A place with no capacity set accepts any group the package allows.
- Demo notices and "do not index" appear only in demo mode.
- The reset uses a secret named `DEMO_DATABASE_URL`, runs only in `Devlynxz/villa-serena-resort-booking`, at about 3:17 AM Manila time.
- Pages work at 375px. `typecheck`, `lint`, `test` and `build` pass before each push.
- Passwords and secret keys are entered by the owner, never by the agent.
- Pushing, opening pull requests and merging each need the owner's yes.
- No database migration is needed.

## Review Focus

1. **A shared link asking for a place that's too small** (`/book?offering=overnight&resource=<cottage>&guests=20`) opens on "No preference" instead of a choice that will be refused. Test in Task 3.
2. **The big villa is taken and only the cottage is free:** a group of 20 choosing "any" is told the date is taken, never placed in the cottage. Test in Task 2.
3. **Raising the guest count after picking a place or date** drops a place that no longer fits and clears the date, so a guest can't reach the review step with a stale choice. Browser check in Task 3.
4. **A normal site with demo mode off** shows no demo wording and stays listed in Google. Tests in Task 5.
5. **The reset runs without its secret:** it stops with a clear error and touches nothing. Check in Task 6.

---

## Files

| File | Change |
|---|---|
| `src/lib/capacity.ts` | New: who fits where |
| `src/server/data/catalog.ts`, `bookings.ts` | Load and enforce capacity |
| `src/server/data/public.ts` | Package limits never exceed the largest place |
| `src/components/booking/types.ts`, `booking-flow.tsx`, `src/app/(public)/book/page.tsx` | Hide places that don't fit; demo note |
| `src/app/(admin)/admin/resources/resource-form.tsx` | Capacity help text |
| `prisma/seeds/sample.ts` | New: sample guest counts and fake phone numbers |
| `prisma/seeds/resort.ts`, `types.ts`, `prisma/seed.ts` | Resort brand only; use the sample helpers |
| `src/components/demo-banner.tsx`, `src/app/layout.tsx`, `src/app/sitemap.ts`, `src/server/demo.ts` | Demo wording and no indexing |
| `.github/workflows/reset-demo.yml` | New: nightly reset |
| `docs/DEMO.md` | New: go-live steps for this demo |

---

### Task 1: Save the finished work

**Files:** the uncommitted changes on `feat/timetable-redesign` (resort, court and salon logos and icons, brand-asset checks, `scripts/demo-sites.mjs`).

- [ ] **Step 1: Check the loose work passes**

Run: `npm run typecheck && npm run lint && npm test && npm run build`
Expected: all exit 0. Postgres must be running on port 5433.

- [ ] **Step 2: Commit in two parts**

```bash
git add prisma/seeds "src/app/(admin)/admin/settings/page.tsx" src/components/brand/business-brand.tsx src/lib src/server/__tests__/demo-photos.test.ts public/demo
git commit -m "feat: demo businesses ship their own logo and app icon"
git add scripts/demo-sites.mjs
git commit -m "chore: launcher for the three demo businesses side by side"
```

Then `git status --short` prints nothing except this plan if it isn't committed yet.

- [ ] **Step 3: With the owner's yes, push `feat/timetable-redesign` and open a pull request to `main`**

The description lists the redesign, photos, logos and the four fixes missing from `main` (`5848bdd`, `dec0259`, `ec81d5b`, `673806e`), and notes the `20261218034429_photos` migration. `gh` isn't installed; use GitHub in the browser.

- [ ] **Step 4: Branch for the rest**

Run: `git switch -c feat/resort-demo`
It's cut from `feat/timetable-redesign`, so work doesn't wait for the merge.

---

### Task 2: Respect how many people a place holds

**Files:**
- Create: `src/lib/capacity.ts`, `src/lib/__tests__/capacity.test.ts`
- Modify: `src/server/data/catalog.ts` (`BookableOffering`, `findBookableOffering`), `src/server/data/bookings.ts` (`prepareBooking`), `src/test/db.ts` (`createResource`), `src/app/(admin)/admin/resources/resource-form.tsx:22`
- Test: `src/server/__tests__/db/create-booking.test.ts`

**Interfaces:**
- Produces:
  - `fitsGuests(capacity: number | null, guests: number): boolean`
  - `groupLimit(maxGuests: number, capacities: readonly (number | null)[]): number`
  - `pickResource(resources: readonly { id: string; capacity: number | null }[], requested: string | undefined, guests: number): string`, returning a resource id or `"any"`
  - `BookableOffering.resources: { id: string; name: string; capacity: number | null }[]` in preference order; `resourceIds` stays
  - test helper `createResource({ capacity?: number })`

- [ ] **Step 1: Write the failing unit tests**

```ts
describe("fitsGuests", () => {
  it("compares the group with the place's capacity", () => {
    expect(fitsGuests(12, 12)).toBe(true);
    expect(fitsGuests(12, 13)).toBe(false);
  });
  it("lets any group into a place with no capacity set", () => {
    expect(fitsGuests(null, 500)).toBe(true);
  });
});

describe("groupLimit", () => {
  it("is the package limit when some place can hold it", () => {
    expect(groupLimit(25, [30, 12])).toBe(25);
    expect(groupLimit(25, [12, null])).toBe(25);
  });
  it("drops to the largest place when none can", () => {
    expect(groupLimit(25, [12, 8])).toBe(12);
  });
  it("is the package limit when there are no places", () => {
    expect(groupLimit(25, [])).toBe(25);
  });
});

describe("pickResource", () => {
  const villa = { id: "villa", capacity: 30 };
  const cottage = { id: "cottage", capacity: 12 };
  it("keeps a requested place that fits", () => {
    expect(pickResource([villa, cottage], "cottage", 10)).toBe("cottage");
  });
  it("falls back to any when the place is too small, unknown or not given", () => {
    expect(pickResource([villa, cottage], "cottage", 20)).toBe("any");
    expect(pickResource([villa, cottage], "nope", 10)).toBe("any");
    expect(pickResource([villa, cottage], undefined, 10)).toBe("any");
  });
  it("picks the only place there is", () => {
    expect(pickResource([villa], undefined, 10)).toBe("villa");
  });
});
```

- [ ] **Step 2: Run them**

Run: `npx vitest run src/lib/__tests__/capacity.test.ts`
Expected: FAIL, cannot find module `../capacity`.

- [ ] **Step 3: Implement `src/lib/capacity.ts` with the three signatures above, then rerun**

Expected: PASS.

- [ ] **Step 4: Write the failing database tests**

Add to `describeDb("createBooking")`. Setup: villa `{ name: "Main Pool Villa", capacity: 30, sortOrder: 0 }`, cottage `{ name: "Kubo Cottage", capacity: 12, sortOrder: 1 }`, one overnight window offering on both with `maxGuests: 25`, date `2030-04-06`, `{ now: NOW }`.

| Test name | Request | Expected |
|---|---|---|
| `refuses a group larger than the chosen place` | cottage, 13 guests | rejects with `{ code: "invalid_guests", message: "Kubo Cottage holds up to 12 guests. Choose another place or a smaller group." }` |
| `accepts a group that exactly fills the place` | cottage, 12 guests | `resourceId` is the cottage |
| `"any" skips places that are too small` | cottage given `sortOrder: -1`, "any", 20 guests | `resourceId` is the villa |
| `"any" never overflows into a small place when the big one is taken` | villa already booked, then "any", 20 guests | rejects with `BookingConflictError` |
| `refuses a group no place can hold` | offering on the cottage only, "any", 20 guests | rejects with `{ code: "invalid_guests", message: "This package holds up to 12 guests." }` |
| `applies to staff bookings too` | cottage, 13 guests, `source: "WALK_IN"` | rejects with code `invalid_guests` |
| `a place with no capacity takes any group the package allows` | place without capacity, 25 guests | resolves |

- [ ] **Step 5: Run them**

Run: `npx vitest run src/server/__tests__/db/create-booking.test.ts`
Expected: the four refusal and "skips" tests FAIL because the booking is accepted; existing tests PASS.

- [ ] **Step 6: Enforce it**

In `findBookableOffering`, select `id`, `name` and `capacity`, and return `resources`. In `prepareBooking`, filter `candidates` with `fitsGuests` immediately after the resource checks and before `resolveSpan`. When nothing is left, throw `BookingInputError("invalid_guests", …)` with the messages above; the second uses `groupLimit`. This covers `previewBooking` as well.

- [ ] **Step 7: Correct the admin help text**

The capacity hint becomes: `The most people it holds. Larger groups can't book it. Leave empty for no limit.`

- [ ] **Step 8: Run everything and commit**

Run: `npm run typecheck && npm run lint && npm test`
Expected: PASS, `src/lib` at 100%.

```bash
git add src && git commit -m "fix: refuse groups larger than the place holds"
```

---

### Task 3: Only offer places that fit

**Files:**
- Modify: `src/server/data/public.ts` (`listPublicOfferings`), `src/components/booking/types.ts`, `src/components/booking/booking-flow.tsx` (`chooseOffering`, `PackageStep`, `WhenStep`), `src/app/(public)/book/page.tsx`
- Test: `src/server/__tests__/db/public-site.test.ts`

**Interfaces:**
- Consumes: `fitsGuests`, `groupLimit`, `pickResource` from Task 2.
- Produces: `FlowResource.capacity: number | null`; `PublicOffering.maxGuests` is never above the largest place's capacity.

- [ ] **Step 1: Write the failing test**

```ts
it("never advertises a group larger than the largest place", async () => {
  const cottage = await createResource({ name: "Kubo Cottage", capacity: 12 });
  await createWindowOffering({ resourceIds: [cottage.id], startMinute: 480, endMinute: 1020, slug: "day-tour", maxGuests: 25 });
  const [offering] = await listPublicOfferings();
  expect(offering!.maxGuests).toBe(12);
});
```

- [ ] **Step 2: Run it**

Run: `npx vitest run src/server/__tests__/db/public-site.test.ts`
Expected: FAIL, received 25.

- [ ] **Step 3: Apply `groupLimit` in `listPublicOfferings`, and cap `includedGuests` at the same number. Rerun**

Expected: PASS.

- [ ] **Step 4: Update the booking flow**

- `book/page.tsx` passes `capacity`, works out `guests` first, then sets `resource` with `pickResource(offering.resources, resourceParam, guests)`.
- `chooseOffering` uses `pickResource` too.
- In "Where?", a place where `fitsGuests` is false is disabled, dimmed, and shows `Holds up to 12` under its name. Places that fit show the same line when capacity is set. `ChoiceCard` gains `disabled?: boolean`.
- The guest picker moves above "Where?", so the group size is known before choosing a place.
- Changing guests updates `resource` through `pickResource` and clears `date` and `time`.
- `WhenStep`'s `resourceFilter` also drops options for places that don't fit.

- [ ] **Step 5: Check it in the browser at 375px and 1280px, light and dark**

With the resort loaded (`SEED_PRESET=resort npm run db:seed`):

1. Overnight, 10 guests: both places can be chosen.
2. Choose Kubo Cottage, raise guests to 13: the cottage is disabled and "No preference" is selected.
3. Pick a date, go back, change guests: the date is cleared and Continue is disabled on the date step.
4. Open `/book?offering=overnight&resource=<cottage id>&guests=20`: "No preference" is selected.
5. The console has no errors, the page doesn't scroll sideways, and axe reports nothing.

- [ ] **Step 6: Run everything and commit**

Run: `npm run typecheck && npm run lint && npm test && npm run build`

```bash
git add src && git commit -m "feat: booking steps only offer places that fit the group"
```

---

### Task 4: Resort brand and safe sample data

**Files:**
- Create: `prisma/seeds/sample.ts`, `src/server/__tests__/seed-sample.test.ts`
- Modify: `prisma/seeds/types.ts`, `prisma/seeds/resort.ts`, `prisma/seed.ts`
- Test: `src/server/__tests__/db/seed.test.ts`

**Interfaces:**
- Produces:
  - `sampleGuestCount(offering: { includedGuests: number; maxGuests: number }, capacity: number | undefined, extra: number): number`
  - `samplePhone(index: number): string`
  - `SeedPresetDefinition.settings.showPoweredBy?: boolean`

- [ ] **Step 1: Write the failing tests**

```ts
it("keeps sample groups within the package and the place", () => {
  expect(sampleGuestCount({ includedGuests: 10, maxGuests: 25 }, 12, 5)).toBe(12);
  expect(sampleGuestCount({ includedGuests: 10, maxGuests: 25 }, undefined, 5)).toBe(15);
  expect(sampleGuestCount({ includedGuests: 10, maxGuests: 12 }, 30, 5)).toBe(12);
});
it("makes obviously fake phone numbers", () => {
  expect(samplePhone(0)).toBe("+63 900 000 0001");
  expect(samplePhone(14)).toBe("+63 900 000 0015");
});
```

In `seed.test.ts`:

```ts
it("resort: its own brand only, with no real-looking phone numbers", async () => {
  seed("resort");
  const settings = await db.settings.findUniqueOrThrow({ where: { id: 1 } });
  expect(settings.showPoweredBy).toBe(false);
  expect(settings.contactPhone).toBe("+63 900 000 0000");
  for (const b of await db.booking.findMany({ include: { resource: true } })) {
    expect(b.customerPhone).toMatch(/^\+63 900 000 00\d\d$/);
    expect(b.guestCount).toBeLessThanOrEqual(b.resource.capacity ?? Infinity);
  }
}, 120_000);
```

- [ ] **Step 2: Run them**

Run: `npx vitest run seed`
Expected: FAIL, missing module and `showPoweredBy` true.

- [ ] **Step 3: Implement**

`seed.ts` calls the helpers for each booking. Keep the existing `rng()` calls for the guest count so sample bookings stay varied; drop the three used for phone numbers. `resort.ts` sets `showPoweredBy: false` and `contactPhone: "+63 900 000 0000"`.

- [ ] **Step 4: Rerun, then reload the resort and look**

Expected: PASS. "Reserva" appears nowhere on `/`, `/book`, `/lookup` or `/sign-in`:

Run: `for p in / /book /lookup /sign-in; do curl -s "http://localhost:3000$p" | grep -ci "powered by"; done`
Expected: `0` four times.

- [ ] **Step 5: Commit**

```bash
git add prisma src && git commit -m "feat: resort demo shows only its own brand and fake phone numbers"
```

---

### Task 5: Say it's a demo, and stay out of Google

**Files:**
- Modify: `src/server/demo.ts`, `src/components/demo-banner.tsx`, `src/app/layout.tsx`, `src/app/sitemap.ts`, `src/components/booking/types.ts`, `src/components/booking/booking-flow.tsx` (`DetailsStep`), `src/app/(public)/book/page.tsx`
- Create: `src/server/__tests__/demo.test.ts`

**Interfaces:**
- Produces: `demoRobots(): { index: false; follow: false } | undefined` in `src/server/demo.ts`; `DemoBanner({ businessName }: { businessName: string })`; `FlowSettings.demo: boolean`.

- [ ] **Step 1: Write the failing tests**

Use `vi.stubEnv("DEMO_MODE", …)` and `renderToString`, as `hold-countdown.test.ts` does. Mock `next/link` with a plain `<a>` if it needs a router.

| Test | Demo on | Demo off |
|---|---|---|
| `demoRobots()` | `{ index: false, follow: false }` | `undefined` |
| `sitemap()` | `[]` | 2 entries |
| `DemoBanner` HTML | contains `Villa Serena isn&#x27;t a real place, and no real money is taken.` | `""` |

- [ ] **Step 2: Run them**

Run: `npx vitest run src/server/__tests__/demo.test.ts`
Expected: FAIL, `demoRobots` is not exported.

- [ ] **Step 3: Implement**

- `generateMetadata` in the root layout sets `robots: demoRobots()`. Don't block pages in `robots.ts`: search engines must be able to read the tag.
- Banner: `Demo site. {businessName} isn't a real place, and no real money is taken.` followed by the existing "Open the admin" link.
- When `settings.demo` is true, the details step shows this note above the fields: `This is a demo. Please don't use your real name, email or phone. Other visitors can see what you enter until the nightly reset.`
- In demo mode the email hint is `No email is sent from this demo.` Otherwise it's unchanged.

- [ ] **Step 4: Rerun the tests, then check both modes**

Expected: PASS. Then run the dev server with `DEMO_MODE=true` and again with it off:

Run: `curl -s http://localhost:3000/ | grep -o '<meta name="robots"[^>]*>'`
Expected: `content="noindex, nofollow"` with demo mode on; no output with it off.

At 375px, check the banner and the note in light and dark. Axe reports nothing on `/`, `/book` and the details step.

- [ ] **Step 5: Run everything and commit**

```bash
git add src && git commit -m "feat: demo sites say they aren't real and stay out of search"
```

---

### Task 6: Nightly reset

**Files:**
- Create: `.github/workflows/reset-demo.yml`

- [ ] **Step 1: Write the workflow**

```yaml
# Reloads the Villa Serena demo every night: wipes the demo database and seeds it again.
# It lives here, not in the app, so no client's site ever contains code that can erase data.
name: Reset demo

on:
  schedule:
    - cron: "17 19 * * *" # 3:17 AM in Manila
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: reset-demo

jobs:
  reset:
    if: github.repository == 'Devlynxz/villa-serena-resort-booking'
    runs-on: ubuntu-latest
    timeout-minutes: 15
    env:
      DATABASE_URL: ${{ secrets.DEMO_DATABASE_URL }}
      DATABASE_URL_UNPOOLED: ${{ secrets.DEMO_DATABASE_URL }}
      SEED_PRESET: resort
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      # The seed wipes first, so a failure part-way leaves the site empty: try once more.
      - run: npx tsx prisma/seed.ts || (sleep 30 && npx tsx prisma/seed.ts)
```

- [ ] **Step 2: Prove the command is safe without its secret**

Run: `DATABASE_URL="" DATABASE_URL_UNPOOLED="" SEED_PRESET=resort npx tsx prisma/seed.ts; echo "exit $?"`
Expected: `Set DATABASE_URL (and ideally DATABASE_URL_UNPOOLED).` and `exit 1`.

- [ ] **Step 3: Prove it restores a vandalised site**

Create a scratch database `reserva_reset_check` on the local Postgres, migrate and seed it. Then rename a package to `HACKED`, delete a place's bookings, and run the seed command against it again.
Expected: four packages with their original names, 15 bookings, no `HACKED`. Drop the scratch database afterwards. Never run this against `reserva_dev`.

- [ ] **Step 4: Commit**

```bash
git add .github && git commit -m "ci: reset the demo every night"
```

The first real run happens in Task 8, once the database and secret exist. Scheduled jobs only run from `main`.

---

### Task 7: The go-live guide

**Files:**
- Create: `docs/DEMO.md`
- Modify: `README.md` (link to it from the demo paragraph, about line 181)

- [ ] **Step 1: Write `docs/DEMO.md`**

A short checklist for this demo that links to `DEPLOY.md` and `PAYMENTS.md` instead of repeating them. It must contain these exact values:

| Vercel variable | Value |
|---|---|
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | set by the Neon integration |
| `BETTER_AUTH_SECRET` | 32+ random characters, entered by the owner |
| `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL` | the site's address |
| `DEMO_MODE` | `true` |
| `PAYMENT_PROVIDER` | `none`, then `paymongo` in Task 9 |
| `RESEND_API_KEY`, `BLOB_READ_WRITE_TOKEN`, `INNGEST_*`, `SEED_*` | leave unset |

It also states:
- the GitHub secret `DEMO_DATABASE_URL` is the **direct** (unpooled) Neon address, never a client's;
- seed passwords must stay unset in both places, because one-click sign-in uses the built-in demo passwords;
- how to run the reset by hand (Actions → Reset demo → Run workflow), and how to turn it back on if GitHub pauses it;
- Vercel's free plan is for personal, non-commercial use.

- [ ] **Step 2: Final check of the branch, then commit**

Run: `npm run typecheck && npm run lint && npm test && npm run build`
Expected: all pass.

```bash
git add docs README.md && git commit -m "docs: how to run the public demo"
```

- [ ] **Step 3: Review the whole branch, then with the owner's yes push `feat/resort-demo` and open its pull request**

Open it after the Task 1 pull request is merged, so it shows only this work.

---

### Task 8: Go live (with the owner)

Both pull requests are merged into `main` first. The owner clicks and enters secrets; the agent guides and checks.

- [ ] **Step 1:** Owner imports `Devlynxz/villa-serena-resort-booking` into Vercel and adds Neon in Singapore, following `docs/DEMO.md`.
- [ ] **Step 2:** Owner sets the variables above and redeploys. Expected: the build log shows the migrations applied, and the site says "This site isn't set up yet".
- [ ] **Step 3:** Owner adds the GitHub secret `DEMO_DATABASE_URL` and runs "Reset demo". Expected: the run is green and the site shows Villa Serena with photos.
- [ ] **Step 4:** Agent checks the live site: the demo banner, the `noindex` tag, a booking up to "Awaiting payment", one-click owner and staff sign-in, a group of 20 refused at Kubo Cottage, and staff unable to open Settings, Team or Reports.
- [ ] **Step 5:** Agent books a test stay and renames a package, then the owner runs the reset again. Expected: both changes are gone.

---

### Task 9: Test payments (with the owner)

- [ ] **Step 1:** Owner creates a PayMongo account and sets `PAYMENT_PROVIDER=paymongo` and the **test** `PAYMONGO_SECRET_KEY` in Vercel. The key must start with `sk_test_`.
- [ ] **Step 2:** Owner registers the webhook for `https://<site>/api/webhooks/paymongo` using the command in `docs/PAYMENTS.md`, sets `PAYMONGO_WEBHOOK_SECRET`, and redeploys.
- [ ] **Step 3:** Book an Overnight stay from a phone on mobile data and pay with a PayMongo test method. Expected: the page changes to Confirmed by itself, and the booking shows in the owner's calendar with the deposit recorded.
- [ ] **Step 4:** The next morning, check that the booking is gone and the sample data is fresh. Then tick off the "It's done when" list in the spec and share the link.
