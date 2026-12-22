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

## Keep out of this repository

This repository is public. Round 2 and Round 3 criteria live in the database
(Admin > Results). Do not commit them, or the Round 2 requirement packs.
