# Villa Serena: front-end design plan

**Status:** direction approved 2026-12-26; clickable prototype waiting for approval
**Date:** 2026-12-26
**Goes with:** `2026-12-26-resort-booking-system-design.md`

Based on the site running locally at 375px and 1280px, light mode. Items marked **(my call)** are open to change.

## 1. What's wrong today

**It doesn't feel like a resort**

1. The logo is an arch, a sun and water with soft lettering. The site is a departure board: dark slate panels, flip tiles, squeezed bold headlines. They belong to two different businesses.
2. On a phone, the dark headline panel covers most of the hero photo. The pool, the thing people are buying, is mostly hidden.
3. The photos look like different resorts. The cottage and day tour show the sea, but Pansol is an inland hot-spring area. The Function Hall and Hall Event photos show two different rooms.

**Booking is harder than it should be**

4. Guests don't see a total until the last step.
5. The guest-count box stretches across the whole page. This is a bug.
6. On a laptop, the calendar is so tall that the bottom bar covers part of it. Dates that can't be booked take up most of the space.
7. "Find my booking" is a small box on an empty page.
8. The footer has no address, phone number or map.

**Worth keeping:** clear prices, real next openings, the four booking steps, large buttons, and working keyboard and screen-reader support.

## 2. Approaches

| | A. Polish the timetable | B. The resort's day (my pick) | C. Photo-led luxury |
|---|---|---|---|
| Idea | Keep the station look, fix the problems | Build the look from the logo, and show each stay as a stretch of one day | Large photos, thin lettering, lots of space |
| Good | Least work | Belongs to this resort only, and answers "which package do I want?" at a glance | Familiar and pretty |
| Bad | Still clashes with the logo | The most design work | Looks like many other resort sites; relies on photos we don't have |

B replaces the timetable look on the public pages. The admin keeps it, because it suits a work screen.

## 3. The idea: one day at the resort

The headline already says it: "from sunrise to the next morning". Every package is a stretch of the same day, so the page draws that day once and lays the stays along it.

```
        6 AM      noon      6 PM     midnight    6 AM      noon
sky     [ dawn   |  day    |  dusk  |  night    |  dawn   |  day  ]

Day Tour   ==============                                    from P8,000
Overnight                      ====================          from P12,000
22 Hours            ==================================       from P16,000
```

- It's the one bold thing on the page. Everything around it stays quiet.
- Tapping a stay shows its photo, price, next open date and a Book button.
- On a phone, the day runs down the screen instead of across.
- It's real information, built from each package's times. If the owner changes the hours, it redraws.
- Hall Event sits below it as its own row, because it's an event, not a stay.
- Businesses that sell time slots (court, salon) keep a plain list.

## 4. The look

### Colour

From the logo and the photos, not a new invention. **(my call)**

| Name | Hex | Used for |
|---|---|---|
| Page | `#FFFFFF` | Background |
| Deep leaf | `#17382F` | Text and the footer |
| Pool | `#2E7D6B` | Buttons and selected items (the owner's brand color) |
| Sun | `#F3E1BD` | Dawn and dusk, small highlights |
| Day sky | `#D5E8EF` | Daytime, quiet panels |
| Night pool | `#1E2A5A` | Night, and the only dark area besides the footer |

Amber stays for the payment countdown. Dark mode uses night pool as its base. Every text color must reach 4.5:1 contrast.

### Type

- **Headlines:** Young Serif. It's sturdy and warm, and sits well beside the logo without copying it. **(my call,** to be confirmed in the mockup.**)**
- **Everything else:** Archivo at normal width. Condensed Archivo is kept only for times and prices.

### Shape

- The logo's arch frames one photo: the chosen stay. It isn't repeated elsewhere.
- Everything is left-aligned. Corners are lightly rounded.
- One moment of movement: the day fills from dawn to night once when the page opens. It's off for people who ask for less motion.

## 5. The pages

### Home

```
Phone                          Laptop
+------------------+           +----------------------------------------+
| logo        menu |           | logo              Find booking  [Book] |
| full pool photo  |           |                                        |
|                  |           |          full pool photo               |
| headline         |           | headline                    [Book now] |
| [Book now]       |           +----------------------------------------+
| the day (down)   |           | the day (across)      | chosen stay    |
| the places       |           | the places: one large, two smaller     |
| what's included  |           | what's included       | find us        |
| find us, footer  |           | questions                              |
+------------------+           | footer: address, phone, map, policy    |
                               +----------------------------------------+
```

- The photo is seen whole. The headline sits below it on every screen: the photo has no part calm enough to read text over.
- "Next openings" moves into the day, so times aren't listed twice.
- The places are shown at different sizes, with how many people each holds.

### Booking

```
Laptop                                       Phone
+-------------------------+-------------+    +--------------------+
| 1 Package               | Your stay   |    | step content       |
| 2 Guests, then place    | photo       |    |                    |
| 3 Date                  | dates       |    |                    |
| 4 Details               | P12,000     |    +--------------------+
|                         | deposit     |    | P12,000 [Continue] |
+-------------------------+-------------+    +--------------------+
```

- A summary stays in view: "from ₱12,000" at first, then the exact total and deposit once a date is chosen. The server works out the price, as it does now.
- Finished steps fold into one line with a Change button, so guests can see and fix earlier answers.
- The calendar gets smaller, starts at the current week, and marks the days that cost the weekend price.
- The number of guests comes before the place, and places that are too small are dimmed. This replaces Task 3 in the build plan.

### Ticket, find my booking, errors

- **Ticket:** the reference in large plain letters instead of flip tiles, the arch photo, the amber countdown, and directions.
- **Find my booking:** the form beside a photo, with what to do if the code is lost.
- **Loading, empty and error states:** the same look, saying what happened and what to do next.

### Staff side

Asked for on 2026-12-26: detailed enough to show a client, starting from sign-in.

| Screen | What's new | What it needs beyond styling |
|---|---|---|
| Sign in | The resort drawn at the current hour in the business's time zone: sky, sun or moon, lit windows, moving water. Says who is there now | A count of groups on site and arriving. Counts only, and only in demo mode: a real resort shouldn't tell strangers how full it is |
| Today | The same day chart as the home page, one row per place, with a line for now. Arrivals and departures below, with "Record cash" beside what's owed | A query for stays overlapping today |
| Calendar | One week, one row per place, each bar as long as the real stay. "Still open" lists what can be sold to a caller | Open counts by stay and day, using the existing availability rules |
| New bookings | A short notice when one arrives | The page checks for new bookings while it's open |
| Bookings, booking, add, reports | New look, same functions | Nothing |

Statuses, roles, prices and payments don't change.

## 6. Photos

One resort needs one set of photos: inland, green, with pools, and one matching hall. I'd find free Unsplash replacements for the cottage, the day tour and the hall, show you the choices, and download only the ones you approve. Credits are updated.

## 7. Order of work

| Step | What | You see |
|---|---|---|
| 1 | Save the finished work (Task 1 of the build plan) | A pull request |
| 2 | **Mockup** of the home page and one booking step, phone and laptop | Something to approve before any real code |
| 3 | Colors, type, header and footer | The new base |
| 4 | Home page and the day | The main change |
| 5 | Booking steps, with the guest limit (Tasks 2 and 3) | Easier booking |
| 6 | Ticket, find my booking, sign-in, error pages, admin colors | Everything matches |
| 6b | Staff side: sign-in, today, calendar, notices | The part that sells it to an owner |
| 7 | New photos | One believable resort |
| 8 | The rest of the build plan (Tasks 4 to 9) | Live |

## 8. How we'll know it's better

- [ ] A first-time visitor can say which package suits them within 10 seconds of opening the home page.
- [ ] On a phone, the pool is visible without scrolling.
- [ ] The price is on screen at every booking step.
- [ ] Nothing on the public site looks like a station board.
- [ ] Works at 375px, 768px and 1280px, light and dark, with no sideways scrolling.
- [ ] axe finds no problems, and booking works with a keyboard alone.
- The court and salon samples moved to `../reserva-court-salon` on 2026-12-26, so they are no longer checked here.
- [ ] No booking or pricing rule changes except the guest limit. All tests pass.

## 9. Not doing

- New booking features, animation beyond the one described, or a chat widget.
- A page builder or theme picker for owners.
- New staff functions beyond the table above.
