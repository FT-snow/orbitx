# OrbitX

A three-round, space-themed hackathon on 13-14 January 2027, with a ₹25,000 prize pool. A team picks one problem statement and
keeps it from idea deck to grand finale. Round 1 submissions go through Unstop,
Round 2 submissions go through this site.

Stack: Next.js 15 + Convex + Tailwind v4 + Bun.

## Setup

```bash
bun install
bunx convex dev --once                              # push functions
bunx convex run seed:setup '{"core":4,"jcc":4}'     # criteria + organizer logins, printed once
bun dev                                             # http://localhost:3000
```

`seed:setup` never deletes data. Running it again adds more logins.

## Routes

- `/` - landing and problem browser
- `/problems/[id]` - full Round 1 brief
- `/login`, `/dashboard` - team status, problem and Round 2 submission
- `/food` - food ordering
- `/admin/login`, `/admin` - organizer desk

## Organizer access

Enforced in Convex on every call (`src/convex/lib/auth.ts`).

| Role | Can use |
| --- | --- |
| `core` | Everything |
| `jcc` | Round 1 judging only |
| `room` | Attendance only |

Create, reset and remove accounts under Admin > Organizers.

## Google sign-in for team leaders

Hidden until both variables hold the same OAuth web client ID:

- `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in the Next.js environment
- `GOOGLE_CLIENT_ID` on Convex: `bunx convex env set GOOGLE_CLIENT_ID <id>`

A leader's Google address must match the leader email imported for the team.

## QR check-in at the door

Off by default. When on, each team's dashboard shows one signed QR pass for the
whole team, and scanning it with Gatehouse
marks the team present here. Admin > Attendance works the same either way and is
the fallback.

OrbitX sends Gatehouse each team's code, name and number of members. It never
sends emails, member names or passwords. Only `core` can sync or switch it.

To turn it on:

1. In Gatehouse, create the event and connect it to
   `https://<deployment>.convex.site/gatehouse/admission`. It shows a token and a
   secret once.
2. Set them on Convex:
   `bunx convex env set GATEHOUSE_API_URL <url>`, then `GATEHOUSE_TOKEN` and
   `GATEHOUSE_SECRET`.
3. Deploy the Convex functions. The schema change only adds two tables and one
   optional setting.
4. Build the site with `NEXT_PUBLIC_GATEHOUSE=on`. Do this after step 3, because
   the new screens call the new functions.
5. Admin > Door check-in: press Sync teams, then Turn on.

Teams need to log in to see their pass, so `SHOW_LOGIN` in
`src/lib/login-visibility.ts` must be `true` by then.

To turn it off quickly, press Turn off in the same tab. Admissions made while it
is off are kept by Gatehouse and arrive when it is turned on again.

`scripts/gatehouse-check.mjs` tests all of this with invented teams. It refuses to
run against anything that is not local.

## Keep out of this repository

This repository is public. Round 2 and Round 3 criteria live in the database
(Admin > Results). Do not commit them, or the Round 2 requirement packs.
