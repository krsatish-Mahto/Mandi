# tasks.md

## Mandi Project - Task Breakdown

**Project Start Date:** October 2, 2026  
**Target Modules:** 9  
**Total Estimated Hours:** ~320 hours (MVP)

---

## Working Through the Plan

Work on one numbered subtask at a time. Before starting it, confirm the scope with the user if a requirement, product decision, or implementation choice is unclear. Record the answer here before doing work that depends on it.

- Start with the first open subtask in the current module. Follow the explicit order in the module where provided.
- Verify the subtask against its checklist. Record the result, check off verified items, and report the next subtask before starting it. Leave unfinished and unverified items open.
- Finish the module's completion check in the [implementation order](#recommended-implementation-order) before moving on, unless the user approves a change in order.

**Current stage:** [Pilot readiness](#pilot-readiness). All nine development modules are complete. Local tests passed. Deployment and field checks remain open.

---

## Module Overview

| # | Module | Priority | Est. Hours | Status | Dependencies |
|---|--------|----------|------------|--------|--------------|
| 1 | Frontend Setup | High | 16 | Done | None |
| 2 | Database & Backend Setup | High | 24 | Done | None |
| 3 | Authentication | High | 25 | Done | Database & Backend Setup, Frontend Setup |
| 4 | User Profile | High | 32 | Done | Authentication |
| 5 | Listings (CRUD) | High | 48 | Done | User Profile |
| 6 | Search & Filters | High | 40 | Done | Listings |
| 7 | Comments System | Medium | 36 | Done | Listings |
| 8 | Direct Chat | Medium | 60 | Done | User Profile, Listings |
| 9 | Notifications | Medium | 24 | Done | Authentication, Chat, Comments, Listings |

---

## 1. Frontend Setup

**Module Goal:** Set up React project with build tools, styling framework, and project structure  
**Priority:** High  
**Estimated Hours:** 16  
**Status:** Done  
**Dependencies:** None

### Sub-tasks

#### 1.1 Initialize React Project with Vite
- [x] Create React app using Vite
- [x] Install Node dependencies (React, ReactDOM, etc.)
- [x] Configure Vite for development and production
- [x] Set up .env.example file
- **Est. Hours:** 3 | **Priority:** High | **Dependencies:** None

#### 1.2 Install & Configure TailwindCSS
- [x] Install TailwindCSS and dependencies
- [x] Configure `tailwind.config.ts` with design tokens
- [x] Set up CSS custom properties (colors, spacing, etc.)
- [x] Create base styles file
- **Est. Hours:** 3 | **Priority:** High | **Dependencies:** 1.1

#### 1.3 Set Up Project Structure
- [x] Create folder structure: src/{components, pages, hooks, services, utils, styles}
- [x] Set up `App.tsx` and `main.tsx` entry points
- [x] Create basic page components (HomePage, AuthPage, etc.)
- **Est. Hours:** 3 | **Priority:** High | **Dependencies:** 1.2

#### 1.4 Install & Configure HTTP Client & Socket.io
- [x] Install Axios for API calls
- [x] Install Socket.io client for real-time chat
- [x] Create API service wrapper (`api.ts`)
- [x] Create Socket.io service wrapper (`socket.ts`)
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 1.3

#### 1.5 Set Up Routing
- [x] Install React Router
- [x] Create route structure (home, auth, listings, chat, profile)
- [x] Add a route guard and use it on the feed. Full auth enforcement is tracked in 3.8.
- **Est. Hours:** 3 | **Priority:** High | **Dependencies:** 1.4

---

## 2. Database & Backend Setup

**Module Goal:** Verify the Express server and prepare its SQLite database for the pilot.

**Priority:** High  
**Estimated Hours:** 24  
**Status:** Done

**Dependencies:** None

### Sub-tasks

#### 2.1 Initialize Node.js Project & Install Dependencies
- [x] Create the TypeScript server workspace
- [x] Install Express, dotenv, CORS, and Helmet
- [x] Verify the installed Node runtime can open and query SQLite through `node:sqlite`
- [x] Install Socket.IO for real-time features
- [x] Create package scripts for development, build, and start
- **Est. Hours:** 3 | **Priority:** High | **Dependencies:** None

#### 2.2 Set Up Express Server
- [x] Create the Express app and initialize Socket.IO in `server/src/index.ts`
- [x] Configure CORS, Helmet, JSON parsing, and error handling
- [x] Replace the PostgreSQL variables in `.env.example` with the SQLite `DB_PATH` setting, then verify that the documented startup command loads it
- Verification on 2026-12-12. `npm run dev` started both workspaces, loaded the root `.env`, created SQLite at the temporary `DB_PATH`, and returned HTTP 200 from `/api/health`.
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 2.1

#### 2.3 Set Up SQLite Database
- [x] Open SQLite using `DB_PATH` in `server/src/config/db.ts` and enable WAL and foreign keys
- [x] Verify the server creates a fresh database at the configured path, writes data, and reads it after restart. Use a temporary database for the check.
- Verification on 2026-12-12. The built server created a fresh database at a temporary `DB_PATH`. Registration returned HTTP 201. After a full server restart, login returned HTTP 200 with the same user ID and saved profile.
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 2.2

#### 2.4 Verify Database Schema
- [x] Define users, OTP verifications, listings, comments, interests, conversations, messages, and notifications in the SQLite schema
- [x] Define indexes for common lookups
- [x] Verify tables, constraints, and indexes on a fresh database
- [x] Document how to apply future schema changes to existing pilot data in the [SQLite migration procedure](ARCHITECTURE.md#applying-a-future-schema-change)
- Verification on 2026-12-12. A fresh temporary SQLite file passed checks for all eight tables, 12 explicit index definitions, primary and foreign keys, cascading deletes, and rejection of duplicate, missing, and invalid values. A sample versioned migration on a temporary snapshot preserved the test data and passed integrity and foreign-key checks.
- **Est. Hours:** 6 | **Priority:** High | **Dependencies:** 2.3

#### 2.5 Set Up Project Structure
- [x] Create folder structure: src/{routes, controllers, models, middleware, services, socket, config}
- [x] Provide a shared database connection for models. `config/db.ts` exports the native SQLite `DatabaseSync` instance, which the user model reuses.
- [x] Configure HTTP request logging
- [x] Ignore SQLite database, WAL, and SHM files in `server/.gitignore` and document the backend setup
- Verification on 2026-12-12. The build and a temporary SQLite smoke test passed for registration, login after restart, the current-user route, listing seller lookup, file uploads and retrieval, API 404s, request logging, and the authenticated Socket.IO handshake. `git check-ignore` confirmed the SQLite file patterns.
- **Est. Hours:** 3 | **Priority:** High | **Dependencies:** 2.2

#### 2.6 Set Up Development Environment
- [x] Configure `tsx watch` and the default backend port `5000`
- [x] Verify `GET /api/health` against the target database setup. The SQLite baseline passed a local smoke test.
- [x] Verify CORS from the actual Vite origin and document both service URLs
- [x] Add a working seed command and verify the setup from a fresh checkout
- Verification on 2026-12-22. A clean export of the tracked files passed `npm ci`. With both default ports occupied, `npm run dev` started Vite on 5174 and the API on 15000 using a separate SQLite database. Health returned HTTP 200, CORS allowed the actual Vite origin and returned HTTP 204 for the login preflight, and an unlisted origin received no allow-origin header. The generated seed password authenticated successfully and a repeat seed left exactly two sample listings (buy and sell). Client typecheck, lint (three existing warnings), and both builds passed. The server lint script is a placeholder. Module 2's completion check passed.
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 2.2, 2.3

---

## 3. Authentication

**Module Goal:** Implement email/password authentication

**Priority:** High  
**Estimated Hours:** 25

**Status:** Done

**Dependencies:** Database & Backend Setup (2), Frontend Setup (1)

The user confirmed email/password authentication with the existing Express, SQLite and JWT backend. Clerk and OTP sign-in are deferred. Registration creates an incomplete profile; email ownership verification and password recovery are deferred. Existing phone numbers may be used as contact details in later profile work.

### Sub-tasks

#### 3.1–3.3 Backend - OTP Services and Endpoints
- Deferred by user decision on 2026-12-22.

#### 3.4 Backend - Email/Password Endpoints
Registration decision (2026-12-22): the user approved email and password only, followed by separate profile setup. Email ownership verification is deferred.
- [x] POST /auth/register - Create user with email & password
- [x] POST /auth/login - Login with email & password
- [x] Use the installed bcryptjs for password hashing
- [x] Add password strength validation (8-character minimum approved by the user)
- [x] Create JWT token generation & refresh logic
- [x] POST /auth/logout - Invalidate token
- Verification on 2026-12-22. `npm run test --workspace=server` passed for registration, concurrent duplicate email prevention, incomplete profile creation, password hashing and validation, login, refresh rotation, expiry, logout, Socket.IO disconnection and rejected reconnect, token revocation after restart, and migration from schema version 0 with existing user data. Client typecheck, lint and both builds passed. Profile UI remains scheduled in Module 4.
- **Est. Hours:** 6 | **Priority:** High | **Dependencies:** 2.4

#### 3.5 Backend - JWT & Auth Middleware
- [x] Create JWT service (generate, verify, decode)
- [x] Create authentication middleware (verify JWT)
- [x] Create token refresh endpoint (POST /auth/refresh)
- [x] Add token expiration logic (24 hours)
- [x] Require an explicit JWT secret in production
- [x] Test JWT verification on protected routes
- Verification on 2026-12-22. Both server integration tests passed, including default 24-hour expiry, refresh and revocation, rejection of missing, malformed, expired, incorrectly signed and unsupported-algorithm tokens, invalid subjects and missing or inactive accounts on protected routes, Socket.IO disconnection on expiry, and production startup rejection for empty, placeholder or short secrets. A generated production secret passed configuration validation. Client typecheck, lint (three existing warnings), and both builds passed.
- **Est. Hours:** 5 | **Priority:** High | **Dependencies:** 3.4

#### 3.6 Frontend - Auth Pages & UI
- [x] Create AuthPage with email/password sign-in and registration tabs
- [x] Create registration and login forms using the shared EmailPasswordForm component
- [x] Add form validation (client-side)
- [x] Add error message display
- **Est. Hours:** 6 | **Priority:** High | **Dependencies:** 1

#### 3.7 Frontend - Auth Service & Hooks
- [x] Create authService (API calls to backend)
- [x] Create useAuth hook (context-based auth state)
- [x] Implement token storage (localStorage)
- [x] Create auth interceptor for API requests (attach JWT)
- [x] Implement auto-logout on token expiration
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 3.6, 1.4

#### 3.8 Frontend - Protected Routes & Auth Guards
- [x] Create `ProtectedRoute` component
- [x] Implement route guards (redirect to login if not authenticated)
- [x] Test authentication flow end-to-end
- [x] Handle edge cases (session expiry, invalid token)
- Verification on 2026-12-22. Headless Chrome with isolated SQLite verified private-route redirection, email/password registration, seven-character rejection, a valid eight-character password, session restoration after reload, server-side logout revocation, incorrect-password rejection, valid login and invalid-token redirection. Both backend integration tests passed, including the removal of OTP routes and rejection of OTP-only accounts. Client typecheck, lint (two existing warnings), and both builds passed. Module 3 completion check passed.
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 3.7, 1.5

---

## 4. User Profile

**Module Goal:** Implement user profile setup, viewing, and editing  
**Priority:** High  
**Estimated Hours:** 32  
**Status:** Done
**Dependencies:** Authentication (3)

### Sub-tasks

#### 4.1 Backend - User Model & Queries
- [x] Create User model with all fields
- [x] Create queries: getUser, updateUser, getUserByPhone, getUserByEmail
- [x] Add user validation (name and village 2–255 characters, bio at most 500 characters)
- [x] Create profile completion check query
- Profile completion requires the four fields documented in the PRD (name, village, bio and photo). Partial updates are allowed and recompute the stored completion flag. Reads check actual profile fields for older records with stale flags. Account credentials and verification flags are excluded from profile updates.
- Verification on 2026-12-22. The isolated user-model and authentication integration tests passed for user lookups, validated partial updates, rejection of credential changes, completion and clearing fields, existing data, and database integrity. Client typecheck, lint (two existing warnings), and both builds passed.
- **Est. Hours:** 3 | **Priority:** High | **Dependencies:** 3

#### 4.2 Backend - Profile Endpoints
- [x] GET /api/users/:id - Get user profile
- [x] PUT /api/users/:id - Update user profile (name, bio, village)
- [x] POST /api/users/:id/profile-picture - Upload profile picture
- [x] GET /api/users/:id/listings - Get user's listings
- [x] Add ownership validation (users can only edit their own profile)
- The public profile excludes email, phone, password hash, precise coordinates and internal account fields. Authenticated edits and picture uploads return the owner's profile, including completion status. The image endpoint accepts one multipart `image` file via the existing local uploader (5 MB limit), stores its relative `/uploads/` URL, and recalculates completion. Image content validation and storage service work remain in 4.3.
- Verification on 2026-12-22. Four integration tests passed against isolated SQLite and upload directories. Profile tests covered public field privacy, valid/missing/invalid IDs, unauthenticated and cross-user edit/upload rejection, input validation, empty or oversized uploads, successful retrieval and replacement of a picture, cleanup after a simulated database write failure, profile completion and owner-specific non-deleted listings. Client typecheck, lint (two existing warnings), and both builds passed.
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 4.1

#### 4.3 Backend - Image Upload Service
- [x] Set up file upload library (Multer)
- [x] Create local image storage integration at `UPLOAD_DIR`
- [x] Add image validation (size, format and decoded dimensions)
- [x] Create image URL generation logic
- The shared service validates JPEG, PNG, WebP and GIF signatures and decodes and re-encodes complete images using Sharp. It strips metadata, corrects JPEG orientation, supports up to 5 MB per image and 25 megapixels across frames, and publishes only validated files under unique names. Multi-image uploads validate every file first and preserve input order. Both upload endpoints use the service and return relative `/uploads/` URLs. The frontend resolves these against the configured API origin.
- Verification on 2026-12-22. Four integration tests passed, including all accepted formats, animated GIF frames, invalid signatures, truncated data, mismatched extensions, exact and excessive upload sizes, decoded dimension limits, metadata stripping, input order, failed batch cleanup, database failure cleanup and image retrieval. The frontend URL resolver was verified with a separate API origin using Vite. Client typecheck, lint (two existing warnings), and both builds passed.
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 4.2

#### 4.4 Frontend - Profile Setup Page (Mandatory After Auth)
- [x] Create ProfileSetupPage component
- [x] Add form fields: Full Name, Village, Bio, Profile Picture
- [x] Add profile picture upload with preview
- [x] Add form validation
- [x] Add "Complete Profile" button
- [x] Redirect to home after completion
- Authenticated users with incomplete profiles are redirected to `/profile/setup` after login or registration and when attempting any protected marketplace route. The form saves real profile details and a picture through the backend, updates shared auth state, and redirects to `/feed` only after the backend confirms completion. Saved text fields survive an image upload failure and permit a retry.
- Verification on 2026-12-22. Isolated headless Chrome checks passed registration, direct route guards, mobile layout, required-picture validation, invalid-upload errors, saved partial fields after reload, returning incomplete-account sign-in, visible photo preview, successful retry, completed-profile redirect, API-hosted avatar display and session restoration. A separate browser check verified normal sign-in for a completed account, direct setup redirection and logout. All four backend integration tests, client typecheck, lint (two existing warnings), and both builds passed.
- **Est. Hours:** 6 | **Priority:** High | **Dependencies:** 3.8

#### 4.5 Frontend - View Profile Page
- [x] Create ProfilePage component
- [x] Display user info: name, village, bio, picture, member since, listings count
- [x] Display rating/reviews (placeholder for MVP)
- [x] Display user's recent listings
- [x] Add "Edit Profile" button (if viewing own profile)
- `/profile` displays the current account and `/profile/:id` displays a selected seller. The page loads public profile data and non-deleted listings from the API and displays total and active listing counts. The owner's private account details and actions remain owner-only. Locally created prototype ads remain visible to their owner and the sample marketplace seller links still work. API listing cards display their actual prices, status and images. Their detail navigation is scheduled in Module 5. Task 4.6 connects the owner-only Edit Profile button to the edit form.
- Verification on 2026-12-22. An isolated browser test passed owner and visitor profile display, real listing counts and prices, local-ad compatibility, API image retrieval, private-field exclusion, mobile layout, missing-user error display and navigation from a sample seller card. Four backend integration tests, client typecheck, lint (two existing warnings), and both builds passed.
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 4.4

#### 4.6 Frontend - Edit Profile Page
- [x] Create EditProfilePage component
- [x] Pre-fill form with current user data
- [x] Allow updating name, bio, village, profile picture
- [x] Add form validation & error handling
- [x] Add "Save Changes" button
- [x] Show success/error messages
- The owner-only Edit Profile link opens `/profile/edit`. The page retrieves the current account and shares the setup form's validation and picture preview. It saves changed text and uploads a selected replacement picture through the owner-only API endpoints. If the upload fails after saving text, the saved details persist and the photo can be retried. Successful changes update the shared auth state and return to the profile with a success message. Cancel returns without saving unsaved changes.
- Verification on 2026-12-22. Isolated browser checks passed edit-route authentication, prefilled fields and picture, mobile layout, cancellation, invalid-field errors, text-only and picture-only updates, unchanged-picture preservation, partial-save errors and upload retry, persisted profile display and owner-only edit controls. Registration and mandatory profile setup were reverified with the shared form. Four backend integration tests, client typecheck, lint (two existing warnings), and both builds passed.
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 4.5

#### 4.7 Frontend - User Service & Hooks
- [x] Create userService (API calls)
- [x] Create useUser hook (fetch & cache user data)
- [x] Create useProfile hook (current user profile)
- [x] Implement image upload helper
- The public profile and listings cache is in memory, keyed by user ID and fresh for 60 seconds. It shares concurrent requests, revalidates stale entries when a profile opens or the window regains focus, and supports retry. Successful details and picture updates invalidate the cache and abort outdated reads. Private current-account information stays in the authenticated context. `useUser` drives the profile view and `useProfile` drives current-account refresh, details updates and picture uploads in the shared form and edit page.
- Verification on 2026-12-22. The new client cache regression test passed for request deduplication, TTL, separate user IDs, public-field isolation, update invalidation, stale in-flight response rejection, external account refresh, photo upload invalidation and error retry. Browser checks confirmed one request pair across repeated profile visits and edit cancellation, one fresh pair after text edits, and another fresh pair after photo replacement. Four backend integration tests, client typecheck, lint (two existing warnings), and both builds passed.
- **Est. Hours:** 3 | **Priority:** High | **Dependencies:** 4.6

#### 4.8 Integration - Profile Completion Flow
- [x] Test mandatory profile setup after auth
- [x] Test redirect to home after setup
- [x] Test profile view, edit, and update
- [x] Test image upload and display
- Verification on 2026-12-22. `npm run test:profile` runs a repeatable Playwright Core test with installed headless Chrome, temporary SQLite data and temporary upload storage. It passed registration, all protected-route guards, required fields, rejected-image handling, partial profile persistence, returning incomplete-account login and photo retry. Completion redirected to the feed, enabled the existing prototype listing form, and displayed the posted listing on the user's profile. Profile edits and replacement photos persisted after a complete API restart and browser reload. Logout revoked the previous token and returning completed accounts skipped setup. The Module 4 completion check passed. The backend listing creation endpoint in Module 5 must enforce the existing profile completion check when it is implemented.
- Root `npm test` passed all five client and backend tests. Client typecheck, lint (two existing warnings) and both builds passed.
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 4.7

---

## 5. Listings (CRUD)

**Module Goal:** Implement create, read, update, delete listings with image uploads  
**Priority:** High  
**Estimated Hours:** 48  
**Status:** Done

**Dependencies:** User Profile (4)

### Sub-tasks

#### 5.1 Backend - Listing Model & Queries
- [x] Create Listing model with all fields
- [x] Create queries: getAllListings, getListingById, getListingsByUser, createListing, updateListing, deleteListing
- [x] Add listing status transitions (active, inactive, sold, expired)
- [x] Add auto-expiration logic (30 days)
- [x] Create listing validation
- The model uses the existing SQLite schema. The public feed query returns active listings, the user query returns all non-deleted statuses, and deletion preserves related records. Creation starts active. Active listings can be paused or marked sold, paused listings can resume, and active and paused listings expire at their 30-day deadline. Expired listings can be reposted by reactivating them with a fresh 30-day deadline. Sold listings are terminal. Expiration runs on startup, every minute and before listing reads and updates. The existing user-listings endpoint uses the model. Listing creation and update validate allowed categories, types, fields, price, coordinates and image count. Image file handling is scheduled in 5.3.
- Verification on 2026-12-23. All six client and server tests passed, including listing creation, nullable fields, invalid updates, image immutability, query ordering, user filtering, status transitions, expiration, reposting, and soft deletion with related data preserved. Client typecheck, lint (two existing warnings), and both builds passed. Server lint remains a placeholder.
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 4

#### 5.2 Backend - Listing Endpoints
- [x] GET /api/listings - Get all listings with pagination
- [x] GET /api/listings/:id - Get single listing
- [x] POST /api/listings - Create new listing
- [x] PUT /api/listings/:id - Update listing (status, details, but not images)
- [x] DELETE /api/listings/:id - Delete listing
- [x] GET /api/users/:id/listings - Get user's listings
- [x] Add ownership validation & error handling
- The public feed returns active listings with `page` and `limit` (defaults 1 and 20, maximum limit 100), plus a total count. Detail and user-listings reads return non-deleted listings with their status and seller information. Creation requires an authenticated account with a complete profile, checked against its current fields. The listing owner is derived from the authenticated account. Updates and soft deletes require ownership. All routes use the shared API response and error format. Creation accepts up to five image URL strings; image file handling remains in 5.3.
- Verification on 2026-12-23. All seven client and server tests passed, covering pagination and totals, invalid IDs and query parameters, unauthenticated mutations, incomplete-profile rejection including stale completion flags, validated creation, cross-user mutation rejection, immutable images, status transitions, expiration, deletion, and the existing user-listings response. Client typecheck, lint (two existing warnings), and both builds passed. Server lint remains a placeholder.
- **Est. Hours:** 6 | **Priority:** High | **Dependencies:** 5.1

#### 5.3 Backend - Image Upload for Listings
- [x] Extend multer for multiple image uploads
- [x] Store image URLs in database
- [x] Add image validation (max 5 images per listing, max 5MB each)
- [x] Create image deletion logic when listing deleted
- [x] Test multi-image upload
- Verified five photos in upload order, retrieval, rejection of oversized, invalid and excess files, and owner-only cleanup. All seven tests, server build and client typecheck passed.
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 4.3, 5.2

#### 5.4 Backend - Listing Status & Expiration
- [x] Create endpoint to update listing status (active/inactive/sold)
- [x] Create background job/cron for auto-expiration after 30 days
- [x] Soft-delete expired listings from the public feed using the expired status
- [x] Block edits to sold and expired listings
- Verified all seven tests. Expiration retains the row and photos for reposting per WORKFLOW.md. Only the owner can repost with a status-only update, starting a new 30-day period. Owners can delete either status.
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 5.2

#### 5.5 Frontend - Create Listing Page
- [x] Create CreateListingPage component
- [x] Add form fields: Type (Sell/Buy), Category, Title, Description, Quantity, Unit, Price, Negotiable, Images
- [x] Add image upload with preview (multiple images)
- [x] Add form validation (required fields, character limits)
- [x] Add "Create Listing" button
- [x] Show success message & redirect to listing detail
- The form sends multipart data to the API and refreshes the seller profile cache. The Chrome profile integration test verified two previews, publication, redirect, detail reload with a stored image and profile visibility. Both builds and client typecheck passed.
- **Est. Hours:** 8 | **Priority:** High | **Dependencies:** 4.8

#### 5.6 Frontend - Listing Detail Page
- [x] Create ListingDetailPage component
- [x] Display image carousel (primary image + thumbnails)
- [x] Display listing details: title, price, distance, quantity, negotiable
- [x] Display seller profile card
- [x] Display "More from Seller" (recent listings)
- [x] Show engagement buttons (like, interested, comment, share). Share copies the link.
- [x] Add "Direct Chat" button
- [x] Make page responsive (mobile & desktop)
- **Est. Hours:** 8 | **Priority:** High | **Dependencies:** 5.5

#### 5.7 Frontend - My Listings Page
- [x] Create MyListingsPage component
- [x] Display all user's listings in card format
- [x] Add edit/delete buttons for each listing
- [x] Add status indicator (active, sold, expired)
- [x] Add "Mark as Sold" button
- [x] Show edit modal/page when user clicks edit
- **Est. Hours:** 6 | **Priority:** High | **Dependencies:** 5.6

#### 5.8 Frontend - Edit Listing Modal
- [x] Create EditListingModal component
- [x] Pre-fill form with current listing data
- [x] Allow updating: title, description, quantity, price, negotiable, status
- [x] Prevent image editing (show read-only)
- [x] Add "Update" button & success/error messages
- [x] Test update flow
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 5.7

#### 5.9 Frontend - Listing Service & Hooks
- [x] Create listingService (API calls)
- [x] Create useListings hook (fetch & cache listings)
- [x] Create useListing hook (fetch single listing)
- [x] Create useMyListings hook (user's listings)
- [x] Implement listing creation helper
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 5.8

#### 5.10 Integration - End-to-End Listing Flow
- [x] Test create listing from home page
- [x] Test view listing detail page
- [x] Test edit/delete listing from my listings
- [x] Test image uploads & display
- [x] Test pagination on listings list
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 5.9

- Verified in Chrome at mobile and desktop widths. The seller posted a sale with two photos from the feed. A second account opened it and could not edit or delete it. The owner edited it, paused and resumed it, marked it sold and deleted it. Twelve buy listings exercised both pages. API tests verified expiry and reposting. Both builds, client typecheck, all seven standard tests and the browser integration test passed.

---

## 6. Search & Filters

**Module Goal:** Implement distance-first filtering (distance, price, category)  
**Priority:** High  
**Estimated Hours:** 40  
**Status:** Done
**Dependencies:** Listings (5)

### Sub-tasks

#### 6.1 Backend - Search & Filter Queries
- [x] Use one parameterized listing query for distance, price range, one or more categories, type and combined filters
- [x] Add pagination support (limit, offset)
- [x] Optimize queries with proper indexes
- **Est. Hours:** 6 | **Priority:** High | **Dependencies:** 5

#### 6.2 Backend - Filter Endpoints
- [x] GET /api/listings?distance=5&price_min=0&price_max=1000&category=produce&type=sell&page=1
- [x] Add validation for filter parameters
- [x] Add error handling for invalid filters
- [x] Return results with total count
- [x] Test filter combinations
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 6.1

#### 6.3 Backend - Distance Calculation
- [x] Implement Haversine formula for distance calculation (lat/long)
- [x] Set user location in profile
- [x] Handle null/missing location gracefully
- [x] Test distance calculation accuracy
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 6.1

#### 6.4 Backend - Search Endpoint
- [x] GET /api/listings/search?q=tomato - Text search by title/description
- [x] Evaluate SQLite full-text search if the pilot needs it. The current substring search also handles partial words. Revisit FTS if pilot timings warrant it.
- [x] Add search term validation
- [x] Return paginated results
- **Est. Hours:** 3 | **Priority:** Medium | **Dependencies:** 6.1

#### 6.5 Frontend - Filter Component
- [x] Create FilterBar component (distance, price, category dropdowns)
- [x] Add distance filter options: 2km, 5km, 10km
- [x] Add price range filter with min/max inputs
- [x] Add category dropdown (Produce, Livestock, Seeds, Tools, Services)
- [x] Add buy/sell toggle
- [x] Add search box
- [x] Make filter bar sticky on scroll
- **Est. Hours:** 6 | **Priority:** High | **Dependencies:** 5.10

#### 6.6 Frontend - Home Feed with Filters
- [x] Integrate FilterBar into HomePage
- [x] Implement filter state management (useState or Context)
- [x] Fetch listings based on active filters
- [x] Display loading state while fetching
- [x] Display empty state if no results
- [x] Add pagination controls
- **Est. Hours:** 6 | **Priority:** High | **Dependencies:** 6.5

#### 6.7 Frontend - Listings Display
- [x] Create ListingCard component (image, title, price, distance, seller, engagement count)
- [x] Display listings in grid layout (responsive 1-2-3 columns)
- [x] Add hover effects & shadows
- [x] Add "See Details" button linking to listing detail page
- [x] Test card display on mobile/desktop
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 6.6

#### 6.8 Frontend - Search Service & Hooks
- [x] Create searchService (API calls with filters)
- [x] Create useSearch hook (manage search state, filters, pagination)
- [x] Create useFilteredListings hook (fetch listings with filters)
- [x] Implement debouncing for search input
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 6.7

#### 6.9 Frontend - User Location
- [x] Get user's location (stored in profile: village, lat/long)
- [x] Implement location picker (map or manual entry)
- [x] Use geolocation API (optional, with permission)
- [x] Store location in user profile
- [x] Use location for distance calculation
- **Est. Hours:** 4 | **Priority:** High | **Dependencies:** 4.8

#### 6.10 Integration - End-to-End Search Flow
- [x] Test distance filter: 2km, 5km, 10km
- [x] Test price range filter
- [x] Test category filter
- [x] Test combined filters
- [x] Test search by text (title/description)
- [x] Test pagination
- [x] Test empty state
- **Est. Hours:** 3 | **Priority:** High | **Dependencies:** 6.9

- Chrome verified title and description search, combined filters, nearest ordering, 2/5/10 km radii, mobile and desktop cards, pagination, empty results, manual coordinates and device location. The API test covered missing locations, invalid filters, village search and distances across the date line. All seven standard tests, both builds and client typecheck passed.

---

## 7. Comments System

**Module Goal:** Implement public comments on listings  
**Priority:** Medium  
**Estimated Hours:** 36  
**Status:** Done
**Dependencies:** Listings (5)

### Sub-tasks

#### 7.1 Backend - Comment Model & Queries
- [x] Create Comment model with fields: id, listing_id, user_id, content, parent_comment_id (for replies), created_at
- [x] Create queries: getCommentsByListing, createComment, deleteComment, getCommentReplies
- [x] Add comment validation (min/max length)
- [x] Add soft delete for comments
- **Est. Hours:** 3 | **Priority:** Medium | **Dependencies:** 5

#### 7.2 Backend - Comment Endpoints
- [x] GET /api/listings/:id/comments - Get all comments for a listing (with pagination)
- [x] POST /api/listings/:id/comments - Create new comment
- [x] DELETE /api/comments/:id - Delete comment (owner or admin only)
- [x] POST /api/comments/:id/replies - Reply to a comment
- [x] GET /api/comments/:id/replies - Get comment replies
- [x] Add ownership validation
- **Est. Hours:** 5 | **Priority:** Medium | **Dependencies:** 7.1

#### 7.3 Backend - Comment Notifications
- [x] Create notification when comment posted on seller's listing
- [x] Create notification when comment replied to
- [x] Store notifications in database
- [x] Verify comment notifications are saved for the intended recipients. The user-facing API is tracked in 9.2.
- **Est. Hours:** 4 | **Priority:** Medium | **Dependencies:** 7.2

#### 7.4 Frontend - Comments Section Component
- [x] Create CommentsSection component
- [x] Display all comments in nested thread format (replies indented)
- [x] Show comment author, timestamp, content
- [x] Add reply button/input
- [x] Add delete button (if owner)
- [x] Implement infinite scroll or pagination
- **Est. Hours:** 6 | **Priority:** Medium | **Dependencies:** 5.6

#### 7.5 Frontend - Comment Input
- [x] Create CommentInput component
- [x] Add text area for comment
- [x] Add character counter (max 500 chars)
- [x] Add submit button
- [x] Add loading/error states
- [x] Implement reply functionality (prefill with @username)
- **Est. Hours:** 4 | **Priority:** Medium | **Dependencies:** 7.4

#### 7.6 Frontend - Like & Interested Buttons (Placeholder)
- [x] Create engagement button component (👍 Like, ❤️ Interested, 💬 Comment, 📤 Share)
- [x] Add click handlers. Like is local only, Share copies the link and Comment jumps to the thread.
- [x] Display count badges
- [x] Style with correct colors & icons
- [x] Test button styling on different screen sizes
- **Est. Hours:** 3 | **Priority:** Medium | **Dependencies:** 5.6

#### 7.7 Frontend - Comment Service & Hooks
- [x] Create commentService (API calls)
- [x] Create useComments hook (fetch comments)
- [x] Create useComment hook (create/delete comment)
- [x] Implement optimistic updates (show comment immediately, update server)
- **Est. Hours:** 4 | **Priority:** Medium | **Dependencies:** 7.6

#### 7.8 Integration - Comments Flow
- [x] Test post comment on listing detail page
- [x] Test reply to comment
- [x] Test delete comment
- [x] Verify notification records and recipients
- [x] Test comment display & threading
- **Est. Hours:** 3 | **Priority:** Medium | **Dependencies:** 7.7

#### 7.9 Backend - Interested Functionality (Phase 2)
- [x] Create Interest model (user_id, listing_id)
- [x] POST /api/listings/:id/interested - Mark as interested
- [x] DELETE /api/listings/:id/interested - Unmark interested
- [x] GET /api/listings/:id/interested - Get interested count & users
- [x] Create notification when user marks interested
- **Est. Hours:** 4 | **Priority:** Medium | **Dependencies:** 7.1

#### 7.10 Frontend - Interested Functionality (Phase 2)
- [x] Implement "Interested" button functionality
- [x] Toggle interested state
- [x] Show interested count
- [x] Add to notifications
- **Est. Hours:** 2 | **Priority:** Medium | **Dependencies:** 7.9

- Verified in Chrome using two accounts. Posting, optimistic rollback, one-level replies, deletion, interest toggling and persistence passed. API tests checked pagination, author and admin permissions, deleted parents, notification recipients and duplicate interest requests. Both builds, client typecheck and all seven standard tests passed.

---

## 8. Direct Chat

**Module Goal:** Implement real-time 1-on-1 messaging with seen status  
**Priority:** Medium  
**Estimated Hours:** 60  
**Status:** Done
**Dependencies:** User Profile (4), Listings (5)

Complete conversation history (8.15) after the conversation endpoints (8.2), so the frontend chat pages can use it when they are connected.

### Sub-tasks

#### 8.1 Backend - Conversation & Message Models
- [x] Create Conversation model (listing_id, buyer_id, seller_id, created_at, updated_at)
- [x] Create Message model (conversation_id, sender_id, receiver_id, content, is_seen, seen_at)
- [x] Create queries: getConversations, getConversationMessages, createMessage, markMessageAsSeen
- [x] Add message validation (max length, non-empty)
- [x] Create unique constraint on conversations (listing, buyer, seller)
- **Est. Hours:** 4 | **Priority:** Medium | **Dependencies:** 5, 4

#### 8.2 Backend - Conversation Endpoints
- [x] GET /api/conversations - Get all conversations for user
- [x] GET /api/conversations/:id - Get single conversation with messages
- [x] POST /api/conversations/listing/:id - Create/get conversation for listing
- [x] GET /api/conversations/:id/messages?page=1 - Get paginated messages
- [x] Add pagination & sorting (newest first)
- **Est. Hours:** 4 | **Priority:** Medium | **Dependencies:** 8.1

#### 8.3 Backend - WebSocket Implementation
- [x] Set up Socket.io server
- [x] Implement socket events: connect, disconnect, join_conversation, leave_conversation
- [x] Implement send_message, receive_message events
- [x] Implement mark_as_seen event
- [x] Test socket connections & message delivery
- **Est. Hours:** 6 | **Priority:** Medium | **Dependencies:** 2.2

#### 8.4 Backend - Message Service
- [x] Create message persistence (save to database)
- [x] Create seen status update logic
- [x] Create conversation update logic (last_message_at, last_message_content)
- [x] Implement socket room management (conversations)
- [x] Add user online/offline status
- **Est. Hours:** 5 | **Priority:** Medium | **Dependencies:** 8.3

#### 8.5 Backend - Chat Handlers
- [x] Create socket handlers file: chatHandlers.ts
- [x] Handle: send_message, mark_as_seen, join_conversation, leave_conversation
- [x] Broadcast messages to receiver
- [x] Broadcast seen status
- [x] Handle disconnections gracefully
- [x] Add error handling & logging
- **Est. Hours:** 6 | **Priority:** Medium | **Dependencies:** 8.4

#### 8.6 Backend - Chat Endpoints
- [x] POST /api/conversations/:id/send-message - Send message (REST fallback)
- [x] POST /api/conversations/:id/mark-seen - Mark messages as seen
- [x] DELETE /api/conversations/:id - Delete conversation
- [x] Test endpoints with automated HTTP and Socket.IO integration tests
- **Est. Hours:** 4 | **Priority:** Medium | **Dependencies:** 8.5

#### 8.7 Frontend - Socket.io Setup
- [x] Create Socket.io service wrapper
- [x] Implement useSocket hook for component integration
- [x] Handle socket connection/disconnection
- [x] Implement socket event listeners
- [x] Test socket connection from frontend
- **Est. Hours:** 4 | **Priority:** Medium | **Dependencies:** 1.4

#### 8.8 Frontend - Chat List Page
- [x] Create ChatListPage component
- [x] Display all conversations in list format
- [x] Show: seller/buyer name, last message preview, timestamp, unread indicator
- [x] Add delete conversation button
- [x] Add click to open chat
- [x] Test responsive layout
- **Est. Hours:** 5 | **Priority:** Medium | **Dependencies:** 8.7

#### 8.9 Frontend - Chat Detail Page
- [x] Create ChatDetailPage component
- [x] Display conversation header (seller/buyer, listing name, online status)
- [x] Display messages in chronological order
- [x] Show sender/receiver with alignment (left/right)
- [x] Display message status (✓ sent, ✓✓ seen)
- [x] Add timestamp for each message
- [x] Implement auto-scroll to latest message
- **Est. Hours:** 6 | **Priority:** Medium | **Dependencies:** 8.8

#### 8.10 Frontend - Message Input & Sending
- [x] Create MessageInput component
- [x] Add text input field
- [x] Add send button
- [x] Implement message sending via Socket.io
- [x] Show loading state while sending
- [x] Handle send errors
- [x] Clear input after send
- **Est. Hours:** 4 | **Priority:** Medium | **Dependencies:** 8.9

#### 8.11 Frontend - Real-time Message Receiving
- [x] Implement Socket.io event listener: new_message
- [x] Add message to chat instantly
- Optional notification sound deferred.
- [x] Handle message from disconnected user
- [x] Test message delivery
- **Est. Hours:** 3 | **Priority:** Medium | **Dependencies:** 8.10

#### 8.12 Frontend - Seen Status
- [x] Implement mark_as_seen on message when chat opened
- [x] Show ✓ (sent) vs ✓✓ (seen) status
- [x] Broadcast seen status to sender
- [x] Update sender's message view
- [x] Test seen status functionality
- **Est. Hours:** 4 | **Priority:** Medium | **Dependencies:** 8.11

#### 8.13 Frontend - Chat Service & Hooks
- [x] Create chatService (API calls for conversations, messages)
- [x] Create useConversations hook (fetch all conversations)
- [x] Create useConversation hook (fetch single conversation)
- [x] Create useChat hook (manage chat state, messages)
- [x] Cache messages in memory for the open conversation
- **Est. Hours:** 4 | **Priority:** Medium | **Dependencies:** 8.12

#### 8.14 Integration - Chat Flow
- [x] Test "Direct Chat" button from listing detail page
- [x] Test conversation creation (buyer → seller)
- [x] Test message sending & receiving
- [x] Test seen status
- Optional typing indicator deferred.
- [x] Test on mobile & desktop
- **Est. Hours:** 5 | **Priority:** Medium | **Dependencies:** 8.13

#### 8.15 Backend - Conversation History
- [x] Persist all messages in database
- [x] Retrieve message history on page load
- [x] Implement pagination for old messages (load more)
- [x] Test message retrieval & ordering
- **Est. Hours:** 3 | **Priority:** Medium | **Dependencies:** 8.2

- Verified in two Chrome sessions at mobile and desktop widths. Direct Chat opens the listing conversation, sends messages both ways, shows seen receipts and reloads history. The API and socket tests verified membership, deduplication on retry, offline delivery, pagination, per-account deletion and read-only history after listing deletion. All seven standard tests, both builds and client typecheck passed.

---

## 9. Notifications

**Module Goal:** Implement in-app notifications for interests, comments, and messages  
**Priority:** Medium  
**Estimated Hours:** 24  
**Status:** Done
**Dependencies:** Authentication (3), Chat (8), Comments (7), Listings (5)

### Sub-tasks

#### 9.1 Backend - Notification Model
- [x] Create Notification model (user_id, type, related_id, message, read, created_at)
- [x] Notification types: new_comment, new_message, new_interest, listing_expired
- [x] Create queries: getUserNotifications, markAsRead, deleteNotification
- [x] Add notification validation
- **Est. Hours:** 3 | **Priority:** Medium | **Dependencies:** 3, 8, 7, 5

#### 9.2 Backend - Notification Endpoints
- [x] GET /api/notifications - Get user's notifications (paginated)
- [x] POST /api/notifications/:id/read - Mark notification as read
- [x] DELETE /api/notifications/:id - Delete notification
- [x] GET /api/notifications/count - Get unread notification count
- [x] Add user ownership validation
- **Est. Hours:** 3 | **Priority:** Medium | **Dependencies:** 9.1

#### 9.3 Backend - Notification Service
- [x] Create notificationService functions: createNotification, notifyUser
- [x] Trigger notifications on: new comment, new message, new interest
- [x] Send notifications via Socket.io
- [x] Store notifications in database
- [x] Add notification deduplication (avoid duplicates)
- **Est. Hours:** 4 | **Priority:** Medium | **Dependencies:** 9.2

#### 9.4 Backend - Socket.io Notifications
- [x] Emit notification events to user socket
- [x] Event: new_notification (send in real-time)
- [x] Event: notification_read
- [x] Event: notification_count_update
- [x] Test notification delivery
- **Est. Hours:** 3 | **Priority:** Medium | **Dependencies:** 8.5

#### 9.5 Frontend - Notification Bell Component
- [x] Create NotificationBell component
- [x] Show unread notification count badge
- [x] Add click to open notification dropdown
- [x] Display recent notifications (5-10)
- [x] Add "View All" link
- **Est. Hours:** 4 | **Priority:** Medium | **Dependencies:** 8.7

#### 9.6 Frontend - Notification List Page
- [x] Create NotificationsPage component
- [x] Display all notifications in list format
- [x] Show notification type with icon (💬 comment, ❤️ interested, 📧 message)
- [x] Show notification message & timestamp
- [x] Add mark as read/unread buttons
- [x] Add delete button
- [x] Add filter by type (optional)
- **Est. Hours:** 4 | **Priority:** Medium | **Dependencies:** 9.5

#### 9.7 Frontend - Real-time Notification Updates
- [x] Implement Socket.io listener: new_notification
- [x] Update notification bell count in real-time
- [x] Add notification to list instantly
- [x] Show notification toast (optional)
- [x] Test real-time updates
- **Est. Hours:** 3 | **Priority:** Medium | **Dependencies:** 9.6

#### 9.8 Frontend - Notification Service & Hooks
- [x] Create notificationService (API calls)
- [x] Create useNotifications hook (fetch notifications)
- [x] Create useNotificationCount hook (get unread count)
- [x] Implement Socket.io listeners
- [x] Add notification polling as fallback
- **Est. Hours:** 3 | **Priority:** Medium | **Dependencies:** 9.7

#### 9.9 Integration - End-to-End Notification Flow
- [x] Test notification when comment posted on listing
- [x] Test notification when interested button clicked
- [x] Test notification when message received
- [x] Test mark as read
- [x] Test notification bell update
- [x] Test delete notification
- **Est. Hours:** 4 | **Priority:** Medium | **Dependencies:** 9.8

#### 9.10 Optional - Toast Notifications
- [x] Create Toast component (success, error, info)
- [x] Show toast on: message sent, comment posted, interest marked
- [x] Auto-dismiss after 3-4 seconds
- [x] Add close button
- **Est. Hours:** 2 | **Priority:** Low | **Dependencies:** 9.9

---

## Recommended Implementation Order

| Order | Work | Completion check |
|---|---|---|
| 1 | [Module 2 · Database & Backend Setup](#2-database--backend-setup) | From a fresh checkout, follow the setup docs, seed the approved database, start both workspaces, and verify `/api/health` and frontend CORS. |
| 2 | [Module 3 · Authentication](#3-authentication) | Register and sign in with email/password, log out, and check that invalid or expired sessions cannot access protected pages or APIs. |
| 3 | [Module 4 · User Profile](#4-user-profile) | A new account can complete its profile, edit it, and see saved changes after reloading. Posting requires a completed profile. |
| 4 | [Module 5 · Listings](#5-listings-crud) | Publish a buy and a sell listing. Confirm a second browser can see them and only the owner can edit, mark sold, or delete them. Verify expiry. |
| 5 | [Module 6 · Search & Filters](#6-search--filters) | Find stored listings using keyword, category, type, price, and radius filters. Verify distance sorting with known locations. |
| 6 | [Module 7 · Comments & Interested](#7-comments-system) | Two accounts can post questions, reply, and toggle interest. Updates persist after reload, and delete permissions are enforced. |
| 7 | [Module 8 · Direct Chat](#8-direct-chat) | Buyer and seller can exchange listing-linked messages across two sessions, see receipts, and reload history. Only conversation members can access it. |
| 8 | [Module 9 · Notifications](#9-notifications) | Listing expiry, comments, interests, and messages generate notifications for the intended recipient. Read state persists after reload. |
| 9 | [Pilot readiness](#pilot-readiness) | Verify the full marketplace flow on the deployed app before inviting users. |

### Pilot Readiness

- [x] Run automated checks for auth, listing ownership, search, and the two-user listing flow.
- [ ] Test sign-in, posting, search, and contact on a low-end Android device with a slow connection. Verify the Hindi and English paths.
- [x] Document backup and restore steps in README.md.
- [ ] Configure the production environment and backups. Test a restore. Verify health checks and email/password authentication after deployment.
- [ ] Confirm the pilot village cluster and launch scope with the user, then run the pilot.

---

## Time Estimates

The original estimate was about 320 hours for all nine modules. Use the individual subtask estimates as a starting point and revise them as work is verified.

---

## Progress Tracking

Use standard Markdown checkboxes for verified completion. Track each module's current status in the overview and record open questions beside the affected task.

```
- [x] Task completed
- [ ] Task open
```

Good luck with Mandi! 🚀
