# MEMORY.md — Project Memory for AI Coding Assistants

> This file is the AI assistant's working memory for the Mandi project.
> Read it at the start of every session. Update it whenever a decision, blocker, or milestone changes.
> Human contributors may read it for context but @AI agents must keep it current.

---

## 1. Project Snapshot

- **Project:** Mandi — hyperlocal rural marketplace (buy/sell within village clusters ≤ 10 km)
- **Today:** TypeScript + React prototype and a committed TypeScript + Express backend foundation. The local backend currently uses SQLite.
- **Client is fully TypeScript** (migration verified 2026-10-18: `tsc --noEmit` clean, vite build green)
- **Repo layout:**
  ```
  mandi/
  ├── client/        # React + Vite + TS frontend (UI complete on mock data)
  ├── server/        # TypeScript Express API with a local SQLite schema
  ├── docs/          # PRD.md, ARCHITECTURE.md, DESIGN.md, WORKFLOW.md, tasks.md,
  │                  # MEMORY.md (this file), RULES.md
  ├── README.md, .env.example, package.json (workspaces: client, server)
  ```
- **Package manager:** npm with workspaces (`client`, `server`). Root scripts run both.

## 2. Tech Stack (decided — do not change without user approval)

| Layer | Choice |
|-------|--------|
| Language | **TypeScript everywhere** (decision 2026-10-17, migrated from JS) |
| Frontend | React 19 + Vite 8 + react-router-dom v7 + TailwindCSS v4 (@tailwindcss/postcss), axios, socket.io-client, oxlint for lint |
| Backend | Node.js with `node:sqlite` (verified on Node 24), Express + TypeScript, Socket.IO, JWT, bcryptjs, tsx for development |
| Database | SQLite for the pilot. Revisit PostgreSQL after the pilot. |
| Auth | Email/password only with bcryptjs; JWT 24h |

## 3. Decision Log

| Date | Decision | Reason |
|------|----------|--------|
| 2026-10-02 | Project created as JS (React JSX client) | Fast prototype |
| 2026-10-17 | **Migrate to TypeScript for the whole project** (user request) | Type safety across client + future server |
| 2026-10-17 | All planning docs moved into `docs/` (PRD, ARCHITECTURE, DESIGN, WORKFLOW, tasks) | Single docs home |
| 2026-10-17 | MVP runs entirely on mock data + localStorage until backend exists | UI-first development |
| 2026-10-17 | `MEMORY.md` + `RULES.md` serve AI coding assistants | Consistent agent behavior |
| 2026-12-12 | User approved SQLite for the pilot | Continue with the existing SQLite backend and revisit PostgreSQL after the pilot |
| 2026-12-22 | User approved email and password only for password registration | Complete the profile separately after registration |
| 2026-12-22 | User selected a minimum password length of 8 characters | Registration accepts passwords of 8 or more characters within bcrypt's 72-byte limit |
| 2026-12-22 | User deferred Clerk and selected email/password only | Keep the existing Express/SQLite JWT authentication; defer OTP sign-in and email ownership verification |
| 2026-12-22 | Use local image storage with Multer and Sharp | Validate and rebuild JPEG, PNG, WebP and GIF images, strip metadata, and enforce 5 MB and 25 megapixel limits |
| 2026-12-22 | Use Playwright Core as a client test-only dependency | Run repeatable profile-flow integration tests with the installed Chrome browser and temporary data |

## 4. Current State (what works)

- Direct chat uses authenticated Socket.IO and a REST fallback. Authentication, profile views, profile updates, listing creation, the feed, My Listings and numeric listing details use the API.
- Pages: Home feed (12 per page, API filters, search, sort), My Listings (edit, pause, resume, sell, repost, delete), Listing detail (gallery, public comments with one level of replies, interest toggle, seller card), Create listing (multipart uploads), Chat (listing-specific conversations, receipts and history), Profile, Edit Profile, mandatory Profile Setup and email/password Auth.
- AuthProvider and `useAuth()` share authentication state. They persist the token, restore the current user through the API, clear expired or rejected sessions, and call the logout endpoint.
- Incomplete profiles must complete `/profile/setup` before accessing protected marketplace pages. `userService` saves name, village, bio and profile pictures through the actual profile APIs. Server-confirmed profile updates refresh the shared auth state and completed profiles proceed to `/feed`.
- `/profile` and `/profile/:id` load real public profiles and user listings. Owner details and actions are displayed only to the profile owner. The view preserves locally created prototype ads and navigation from mock sellers during the listing migration. `/profile/edit` loads the current user's data, uses the shared profile form to save details and photo changes, and redirects to the updated profile with success feedback.
- `useUser` shares public profiles and listings in a 60-second memory cache, deduplicates requests and refreshes after profile updates or stale navigation/focus. `useProfile` refreshes and updates the authenticated account through `userService`, including photo uploads. Private account fields remain in auth state and are excluded from the public cache.
- The local API has health, email/password registration and login, current user, refresh, logout, public user profiles, owner-only profile edits and picture uploads, generic image upload, and user-listings routes. OTP sign-in endpoints are removed. Password registration leaves email verification and profile completion pending. Refresh and logout revoke JWTs in SQLite schema version 1 and disconnect the corresponding Socket.IO session. HTTP and Socket.IO share the HS256 verifier, tokens expire after 24 hours by default, and production requires an explicit secret of at least 32 bytes.
- Profile and generic uploads share image validation and local storage in `server/src/services/images.ts`. Files are decoded and re-encoded using Sharp before publication. The `resolveImageUrl` client helper resolves relative upload URLs against the API origin.
- The backend listing model provides validated CRUD queries over SQLite, with active-only feed results, non-deleted owner listings, soft deletion, and status transitions. Active and paused listings expire after 30 days through startup, periodic and query-time checks. Reactivating an expired listing renews its deadline. Sold listings are terminal. The existing user-listings endpoint uses the model.
- Listing CRUD HTTP routes are available at `/api/listings` and `/api/listings/:id`. The feed uses SQLite pagination with a default of 20 and maximum of 100 items per page. Detail and mutation responses contain `data.listing`; feed responses contain `data.listings`, `total`, `page` and `limit` within `data`. Creation requires a complete profile and derives the owner from the authenticated user. Updates and deletes enforce ownership. The existing `/api/users/:id/listings` response remains an array within `data`.
- Mock storage keys: `mandi_mock_listings`, `mandi_mock_comments`, plus `token` / `user`.
- **All source is TS/TSX** — 22 files migrated, shared types in `client/src/types/index.ts`.
- Tailwind v4 wired via `@config "../tailwind.config.ts"` in `src/index.css` (custom tokens verified generating in build output).
- **These mock flows must be replaced or kept functional when real backend lands (finally wire api.ts / socket.ts).**

## 5. Module Status (matches docs/tasks.md)

| # | Module | Status |
|---|--------|--------|
| 1 | Frontend setup (now TS) | ✅ Done |
| 2 | DB & Backend setup | Done |
| 3 | Auth (email/password + JWT) | Done |
| 4 | User Profile | Done |
| 5 | Listings CRUD | Done |
| 6 | Search & Filters | Done |
| 7 | Comments + Interested | Done |
| 8 | Direct Chat (Socket.io, seen status) | Done |
| 9 | Notifications | Done |

## 6. Known Gotchas / Debt

- **Tailwind v4** — theme tokens are defined in `client/tailwind.config.ts` (full *replace*, not extend — add every used shade explicitly) and loaded via `@config` in `src/index.css`. Custom classes used: `xs:` breakpoint, `aspect-16/10`, `line-clamp-2`, `shadow-xs/xl`, colors: primary/dark/success…
- **oxlint (not ESLint)** is the linter: `npm run lint --workspace=client`. One existing warning in Footer remains.
- Typecheck: `npm run typecheck --workspace=client` (`tsc --noEmit`, strict mode).
- `npm test` runs the client user-service cache regression test and the server authentication, user, profile, listing, comment, interest and chat tests, using temporary SQLite data for backend checks. `npm run test:profile` runs the isolated Playwright Core browser integration test with installed Chrome (or `MANDI_CHROME_PATH`). Add checks alongside the modules they cover.
- The backend loads the root `.env` during npm workspace startup. Environment variables and an existing `server/.env` take precedence. Relative `DB_PATH` values resolve from `server/`. Vite reads frontend overrides (`VITE_API_URL` and `VITE_SOCKET_URL`) from `client/.env.local`.
- A previous session had *claimed* the TS migration in this file while all sources were still JSX — always verify claims against the filesystem.

## 7. Next Steps (in order)

1. **Pilot readiness:** Verify the deployed application, backups and Android workflow. Confirm the pilot village cluster and launch scope before inviting users.
2. Work through one subtask at a time. Ask the user about unclear requirements or implementation choices before starting work that depends on the answer. Record verification and update progress after each subtask.
3. Follow the module sequence in `docs/tasks.md` (Auth → Profile → Listings → Search → Comments → Chat → Notifications → pilot readiness).

## 8. Session Log

| Date | Session summary |
|------|-----------------|
| 2026-10-02 | Initial repo: docs, README, React JS client skeleton |
| 2026-10-(mid) | Built complete mock-data UI (pages, components). Uncommitted |
| 2026-10-17 | Attempted TS migration + docs/ restructure — **left half-done** (types installed only, sources still JSX, RULES.md missing, MEMORY.md overstated progress) |
| 2026-10-18 | **Completed TS migration**: all 22 client sources → .ts/.tsx w/ strict types, tsconfig + vite/tailwind/postcss configs → .ts, shared types in `src/types/index.ts`, fixed Tailwind v4 `@config` wiring + missing tokens, created RULES.md, corrected this file. Verified: tsc clean, vite build green, oxlint 3 warnings only |

---

*Last updated 2026-12-27. All nine development modules are complete. Notifications support a live bell, five recent items, paginated history, type filters, read and unread toggles, deletion, toasts and polling fallback. All seven automated tests, the two-account Chrome flow, builds and client typecheck passed. The existing Footer lint warning remains. README.md documents backup and restore. Production and field checks are pending.*
