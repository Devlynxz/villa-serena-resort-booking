# Villa Serena: the resort booking system

> **Changed later on 2026-12-26:** the court and salon samples were moved to their own project, `../reserva-court-salon`. Where this document says they stay in the code, that no longer applies.

**Status:** approved 2026-12-26
**Date:** 2026-12-26

Items marked **(my call)** were filled in while writing. Change any of them before approving.

## 1. What we're making and why

One resort, live on the internet: **Villa Serena Private Resort**. Visitors see a complete resort website, book a package, pay a test deposit and get a confirmed booking. They can then open the owner's side and see how the resort runs it.

Villa Serena is made up. The site is a public demo.

**Why:** the booking system works on one computer but isn't live anywhere. Trying it is more convincing than hearing about it, and running one business for real shows what setting up the next one needs. **(my call:** the purpose, a link to show resort owners, was suggested in our conversation and not confirmed.**)**

### What happens to Reserva

Reserva is the name of the code behind the site. The brand visitors see is the resort.

| | Before | Now |
|---|---|---|
| What visitors see | Resort, with "Powered by Reserva" | Resort only; that line is switched off **(my call)** |
| Businesses we work on | Resort, court, salon | Resort only |
| Court and salon samples | Shown side by side | Left in the code, not developed or shown |
| The code itself | Reserva | Still Reserva |

Deleting Reserva would delete the working booking system. Deleting the court and salon samples would remove about 120 lines and make the resort no better.

### Goals

- Anyone with the link can book a stay on a phone and see it confirmed.
- Anyone can try the owner's and staff's side with one click.
- The site looks right every morning without anyone tidying it.
- Starting a real resort later means changing content and keys, not rebuilding.

### Not doing

- Real bookings or real money.
- New work for courts or salons.
- A shared site where businesses sign themselves up.
- Refunds or date changes inside the system, add-ons, or guest accounts.

### What would make it a failure

- A visitor thinks the resort is real and turns up, or calls a stranger's phone number.
- A visitor's real name or email stays visible to other visitors.
- Someone opens the link and finds it vandalised, empty or down.
- Code that can erase a database ends up inside a real client's website.

## 2. The resort

This is already in `prisma/seeds/resort.ts`.

### Places

| Place | Holds | About |
|---|---|---|
| Main Pool Villa | 30 | Two storeys, 12-metre heated pool, four rooms, videoke lounge |
| Kubo Cottage | 12 | Native-style cottage with a plunge pool and garden |
| Function Hall | 150 | Air-conditioned, with a stage and sound system |

### Packages

| Package | Time | Weekday | Weekend | Guests included | Most guests | Each extra guest | Where |
|---|---|---|---|---|---|---|---|
| Day Tour | 8 AM to 5 PM | ₱8,000 | ₱10,000 | 10 | 25 | ₱250 | Villa or cottage |
| Overnight | 7 PM to 7 AM next day | ₱12,000 | ₱15,000 | 10 | 25 | ₱300 | Villa or cottage |
| 22 Hours | 2 PM to 12 PM next day | ₱16,000 | ₱19,000 | 10 | 25 | ₱300 | Villa or cottage |
| Hall Event | 8 AM to 5 PM | ₱25,000 | ₱30,000 | 100 | 150 | ₱150 | Function Hall |

### Rules

- **Weekend price:** stays that start on a Friday or Saturday.
- **Holy Week:** one and a half times the price, before extra-guest fees.
- **Deposit:** 50% online. The rest is paid on arrival.
- **Hold:** a date is kept for 15 minutes while the guest pays, then released.
- **Booking window:** from 2 hours to 180 days ahead.
- **Cleaning time:** 1 hour after a stay, 2 hours after a hall event.
- **No double booking:** the database refuses overlapping stays, cleaning time included. A Day Tour and an Overnight fit on the same day. A 22 Hours stay blocks both.

## 3. How it works

### The guest

```
Home page          Choose         Pick a date     Your details    Review
next openings  ->  package,   ->  open dates  ->  name, email ->  price, deposit,
packages           guests         only                            agree to policy
                                                                       |
Booking page   <-  Payment confirmed  <-  Pay the deposit  <-----------+
reference code     automatically          (test GCash, Maya or card)
```

Guests never create an account. They can find a booking again with its reference code and email.

### The resort's side

| Screen | Owner | Staff |
|---|---|---|
| Dashboard, calendar, bookings | Yes | Yes |
| Add a walk-in or Messenger booking, record cash | Yes | Yes |
| Places, packages, special rates, blocked dates | Yes | Yes |
| Reports | Yes | No |
| Settings and team | Can look, can't change (demo) | No |

### Life of a booking

```
Awaiting payment --paid--------------> Confirmed --stay is over--> Completed
      |                                    |
      +--15 minutes pass--> Expired        +--didn't arrive--> No-show
      +--cancelled--------> Cancelled      +--cancelled------> Cancelled
```

An online booking is confirmed only by PayMongo's signed message or by staff. Bookings that staff enter themselves can start as confirmed. A guest's browser can never confirm one.

## 4. Approaches

Strangers will sign in as the owner, so the demo needs a regular reset.

| | A. Nightly reset from GitHub | B. The app resets itself | C. View-only admin |
|---|---|---|---|
| How | A scheduled job reloads the resort data | A nightly job inside the site | Turn off every change |
| Good | Little new code; real sites never contain erase code | Everything in one place | Nothing can be vandalised |
| Bad | Needs the database address in GitHub's secrets; can pause when the project goes quiet | One more service; erase code in every client's site | The calendar still empties; visitors can't try anything |

**Chosen: A (my call).** You asked for the full plan before picking, so this uses my recommendation.

**Also considered: deleting the court and salon code.** Rejected for the reasons in section 1.

## 5. What needs building

The booking system exists. These are the gaps.

1. **Respect how many people a place holds.** Today a group of 25 can book the 12-person cottage, or be put there automatically under "any open place".
   - A place that's too small for the group must not be offered, chosen automatically or accepted by the server. This covers online and staff bookings.
   - A place with no capacity set accepts any group the package allows.
   - The admin field currently says capacity is "for your reference". That text changes.
   - This fixes real clients' sites too.
2. **Resort brand only.** Switch off "Powered by Reserva" in the resort's data. Commit the finished logo and icon.
3. **Make it plain that it's a demo.**
   - The banner says Villa Serena isn't a real resort and no real money is taken.
   - The booking form's details step asks visitors not to enter real details.
   - Both appear only in demo mode.
4. **Fake phone numbers.** Sample guests get random numbers that look real, and so does the resort. Replace them all with numbers that are clearly fake and won't reach anyone.
5. **Keep it out of Google (my call).** In demo mode, every page asks search engines not to list it. Shared links still show a preview.
6. **Nightly reset.**
   - A GitHub Actions job runs the existing loader with the resort data at about 3:17 AM Manila time, and can also be started by hand.
   - It uses a secret named `DEMO_DATABASE_URL` and runs only in the `Devlynxz/villa-serena-resort-booking` repository, so a copy made for a client can't erase anything.
   - If it fails, the run fails visibly, so GitHub can notify you.

**Left to the builder:** exact wording, how capacity is checked, and test layout. Every item needs tests except wording and the scheduled job. Pages must work at 375px, and typecheck, lint, tests and build must pass.

## 6. Going live

| Step | You | Me |
|---|---|---|
| **1. Tidy up** | Approve the pull request | Commit loose work; put the redesign, the four fixes and the logos into `main` |
| **2. Build** | Look it over | Section 5, tested |
| **3. Go live** | Create the Vercel project and Neon database; enter the secrets | Tell you each click and value; check the result |
| **4. Payments** | Create a PayMongo account; copy its test keys into Vercel | Guide the webhook setup; test a full booking |
| **5. Check** | Try it on your own phone | Run the checklist below |

I never handle passwords or secret keys. You enter those yourself.

**Services**

| Service | For | Needed |
|---|---|---|
| Vercel | Running the site | Step 3 |
| Neon | The database | Step 3 |
| GitHub | The code and the nightly reset | Already have it |
| PayMongo, test mode | Test deposits | Step 4 |
| Resend | Email | No. Left off so nobody can use the demo to email strangers |
| Vercel Blob | Photo uploads | No. Uploads are locked in the demo |
| Inngest | Background jobs | No. Holds are still released when someone next books |

Vercel's free plan is for personal, non-commercial use. A real client's site needs a paid plan.

**It's done when**

- [ ] A phone on mobile data can open the link, book an Overnight stay, pay with a test method and see "Confirmed".
- [ ] That booking appears in the owner's calendar.
- [ ] A group of 20 can't book Kubo Cottage.
- [ ] Two people can't book the same place and time.
- [ ] Staff can't open Settings, Team or Reports.
- [ ] After a night, the test booking is gone and the sample data is fresh.
- [ ] "Reserva" appears nowhere on the pages visitors see.

## 7. Risks

| Risk | What we do |
|---|---|
| A visitor vandalises the site | Reset every night; start one by hand if needed |
| A visitor enters real details anyway | Visible to others for up to a day, then erased |
| The site shows "not set up yet" during a reset | Accepted: brief, at about 3 AM |
| GitHub pauses the nightly job after about 60 quiet days | Turn it back on in GitHub, or start it by hand |
| Someone mistakes it for a real resort | Banner on every page, fake phone numbers, not listed in Google |

## 8. Later: a real resort

Each real resort gets its own site and database, with demo mode off. What changes:

- their name, logo, places, packages, prices, rules and photos;
- PayMongo with live keys, which needs their approved business account;
- email, photo storage and background jobs switched on;
- no nightly reset, ever.

The resort's policy lets guests move a deposit to another date, but the system can't change a booking's date. Staff would cancel and re-enter it. A real resort may want that built first.

We decide whether to build an easier setup screen after doing this once, when we know which parts are slow.
