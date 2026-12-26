# ARCHITECTURE.md

## System Overview

Mandi is a hyperlocal marketplace platform that connects buyers and sellers within nearby villages. This document outlines the technical architecture, database design, API structure, and real-time communication strategy.

---

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Client Layer (React)                      │
│          (Web App - Responsive for mobile & desktop)        │
└────────────────────┬────────────────────────────────────────┘
                     │
        ┌────────────┴────────────┐
        │                         │
        ▼                         ▼
┌──────────────────┐      ┌──────────────────┐
│   REST API       │      │   WebSocket      │
│  (Express.js)    │      │  (Socket.io)     │
│                  │      │                  │
│ • Auth           │      │ • Live Chat      │
│ • Listings       │      │ • Notifications  │
│ • Search/Filter  │      │ • Seen Status    │
│ • User Profiles  │      │                  │
└────────┬─────────┘      └────────┬─────────┘
         │                         │
         └────────────┬────────────┘
                      │
                      ▼
         ┌────────────────────────┐
         │   PostgreSQL Database  │
         │                        │
         │ • Users               │
         │ • Listings            │
         │ • Messages            │
         │ • Authentication      │
         └────────────────────────┘
```

---

## Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | React 18+ | UI framework |
| | TailwindCSS | Styling |
| | Vite | Build tool |
| | Axios | HTTP client |
| | Socket.io Client | Real-time chat |
| **Backend** | Node.js 18+ | Runtime |
| | Express.js | Web framework |
| | Socket.io | WebSocket server |
| | JWT | Token-based auth |
| | bcryptjs | Password hashing |
| **Database** | PostgreSQL | Primary datastore |
| **Deployment** | Docker | Containerization |
| | AWS / Railway / Render | Hosting |

---

## Pilot SQLite Schema and Migrations

The pilot uses the SQLite schema in [`server/src/config/db.ts`](../server/src/config/db.ts). Startup creates missing tables and indexes and applies migration 1, which adds the `revoked_tokens` table and its expiry index to schema version 0. Changes to existing table definitions require a migration for databases that already have those tables.

### Applying a future schema change

1. Commit a numbered migration with the schema change. The current schema is version `1`; the original schema was version `0`. Read `PRAGMA user_version` before applying a migration and require the expected starting version. Apply migrations in order. [SQLite user version](https://sqlite.org/pragma.html#pragma_user_version)
2. Stop the API and any other writers before the pilot upgrade. Confirm the target file from `DB_PATH` and use `VACUUM INTO` with a new filename to take a pre-upgrade snapshot. Keep that snapshot intact and rehearse the migration on a separate copy containing pilot data. Also verify that a newly created database reaches the same schema. [SQLite snapshots](https://sqlite.org/lang_vacuum.html#vacuum_with_an_into_clause)
3. Use `BEGIN IMMEDIATE` for the migration transaction. Use SQLite's documented table rebuild procedure for changes that require it, including recreating affected indexes, triggers, and views. Check that `PRAGMA foreign_key_check` returns zero rows, `PRAGMA integrity_check` returns `ok`, and the expected data is present. Roll back on failure. On success, set the new `PRAGMA user_version` in the same transaction and commit. [SQLite table rebuild procedure](https://sqlite.org/lang_altertable.html#making_other_kinds_of_table_schema_changes) · [SQLite integrity checks](https://sqlite.org/pragma.html#pragma_integrity_check)
4. Run the rehearsed migration against the pilot database, then verify the API and affected workflows before reopening access. If verification fails after commit, stop the API and restart the previous release against a working copy of the pre-upgrade snapshot by setting `DB_PATH` to that copy. Keep the failed database for diagnosis.

## Original Database Design Sketches

The SQL sketches below describe the original design. Use the SQLite source above for the implemented pilot schema.

### 1. Users Table

```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  phone_number VARCHAR(15) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE,
  password_hash VARCHAR(255),
  full_name VARCHAR(255) NOT NULL,
  village_name VARCHAR(255) NOT NULL,
  latitude DECIMAL(10, 8),
  longitude DECIMAL(11, 8),
  profile_picture_url TEXT,
  bio TEXT,
  phone_verified BOOLEAN DEFAULT FALSE,
  email_verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  last_login TIMESTAMP,
  is_active BOOLEAN DEFAULT TRUE
);
```

### 2. OTP Verification Table (retained from the original schema)

This table is retained for database compatibility. OTP authentication is deferred and the API exposes email/password authentication only.

```sql
CREATE TABLE otp_verifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  otp_code VARCHAR(6) NOT NULL,
  otp_type ENUM('phone', 'email') NOT NULL,
  destination VARCHAR(255) NOT NULL,
  attempts INT DEFAULT 0,
  max_attempts INT DEFAULT 3,
  expires_at TIMESTAMP NOT NULL,
  verified_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_otp_user_type ON otp_verifications(user_id, otp_type);
```

### 3. Listings Table

```sql
CREATE TABLE listings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  category ENUM('produce', 'livestock', 'seeds', 'tools', 'services', 'other') NOT NULL,
  listing_type ENUM('sell', 'buy') NOT NULL,
  quantity VARCHAR(100),
  unit VARCHAR(50),
  price DECIMAL(10, 2),
  price_negotiable BOOLEAN DEFAULT TRUE,
  image_urls TEXT[],
  village_name VARCHAR(255) NOT NULL,
  latitude DECIMAL(10, 8),
  longitude DECIMAL(11, 8),
  status ENUM('active', 'inactive', 'sold', 'expired') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  expires_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP + INTERVAL '30 days'
);

CREATE INDEX idx_listings_user ON listings(user_id);
CREATE INDEX idx_listings_category ON listings(category);
CREATE INDEX idx_listings_type ON listings(listing_type);
CREATE INDEX idx_listings_village ON listings(village_name);
CREATE INDEX idx_listings_status ON listings(status);
```

### 4. Messages Table

```sql
CREATE TABLE messages (
  id SERIAL PRIMARY KEY,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  is_seen BOOLEAN DEFAULT FALSE,
  seen_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_messages_conversation ON messages(conversation_id);
CREATE INDEX idx_messages_sender ON messages(sender_id);
CREATE INDEX idx_messages_receiver ON messages(receiver_id);
CREATE INDEX idx_messages_created ON messages(created_at DESC);
```

### 5. Conversations Table

```sql
CREATE TABLE conversations (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER REFERENCES listings(id) ON DELETE CASCADE,
  buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_message_at TIMESTAMP,
  last_message_content TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE(listing_id, buyer_id, seller_id)
);

CREATE INDEX idx_conversations_buyer ON conversations(buyer_id);
CREATE INDEX idx_conversations_seller ON conversations(seller_id);
CREATE INDEX idx_conversations_listing ON conversations(listing_id);
```

---

## Authentication Flow

### Email/Password Registration

```
┌─────────────┐
│   User      │
└──────┬──────┘
       │
       │ 1. Enter email & password
       ▼
┌──────────────────────────────┐
│  POST /auth/register         │
│  (Hash password, create user)│
└──────┬───────────────────────┘
       │
       │ 2. JWT issued
       ▼
┌──────────────┐
│  Logged In   │
└──────────────┘
```

---

## Real-time Chat Architecture

### WebSocket Flow (Socket.io)

```
Client (React)                  Server (Node.js/Socket.io)
     │                                    │
     │──── socket.connect() ────────────▶ │
     │                                    │
     │◀────── connection ack ────────────│
     │                                    │
     │──── join_conversation(conv_id) ──▶│
     │                                    │ (Subscribe to room)
     │◀──── joined_conversation ────────│
     │                                    │
     │──── send_message(msg) ───────────▶│
     │                                    │ (Save to DB)
     │◀──── message_sent(id, timestamp)─│
     │                                    │
     │◀──── new_message(msg) ───────────│ (Broadcast to receiver)
     │                                    │
     │──── mark_as_seen(msg_id) ────────▶│
     │                                    │ (Update DB, broadcast)
     │◀──── message_seen(msg_id) ──────│
```

### Message Lifecycle

1. **Sender sends message** → Message stored in DB with `is_seen = FALSE`
2. **Receiver receives message** → Real-time notification (in-app)
3. **Receiver opens chat** → Automatically marks messages as seen
4. **Sender sees "seen" indicator** → Timestamp displayed

### Socket Events

| Event | Direction | Payload | Purpose |
|-------|-----------|---------|---------|
| `join_conversation` | Client → Server | `{ conversation_id }` | Subscribe to chat room |
| `send_message` | Client → Server | `{ conversation_id, content }` | Send new message |
| `new_message` | Server → Client | `{ id, sender_id, content, timestamp }` | Receive new message |
| `message_sent` | Server → Client | Stored message | Confirm message delivery |
| `mark_as_seen` | Client → Server | `{ conversation_id, message_ids? }` | Mark received messages as seen |
| `message_seen` | Server → Client | `{ message_ids[], seen_at }` | Broadcast seen status |
| `leave_conversation` | Client → Server | `{ conversation_id }` | Unsubscribe from room |

---

## API Endpoints

### Authentication

```
POST /api/auth/register
  Body: { email, password }
  Response: { success, message, data: { token, user } }

POST /api/auth/login
  Body: { email, password }
  Response: { success, message, data: { token, user } }

GET /api/auth/me
  Headers: { Authorization: Bearer <token> }
  Response: { success, message, data: user }

POST /api/auth/refresh
  Headers: { Authorization: Bearer <token> }
  Response: { success, message, data: { token } }

POST /api/auth/logout
  Headers: { Authorization: Bearer <token> }
  Response: { success, message, data: null }
```

Password registration accepts email and password, leaving `email_verified` and
`profile_complete` false. New passwords must contain at least 8 Unicode characters
and fit within bcrypt's 72-byte UTF-8 limit. Refresh replaces the currently valid
JWT and revokes the previous one; logout revokes the current JWT. SQLite stores
SHA-256 token digests until expiry so revocation survives server restarts. Email
ownership verification and password recovery are deferred. Profile completion remains a Module 4 task.

The user model supports lookup by ID, email (case insensitive) and contact phone number. Profile updates accept partial name, village, bio, picture URL and coordinates. Names and village names must contain 2–255 characters, and bios have a 500-character maximum. Completion requires a name, village, nonempty bio and profile picture, as defined by the profile workflow. Updates recalculate `profile_complete` in a transaction and authentication reads check the actual profile fields to accommodate previously stored completion flags.

The JWT service signs with HS256, verifies signatures and expiration before
decoding claims, and checks that the referenced user is active. Tokens expire
after 24 hours by default. HTTP protected routes and Socket.IO handshakes share
this verifier, and established sockets disconnect at token expiry or revocation.
Production startup requires an explicitly configured random JWT secret of at
least 32 bytes, in line with the HS256 key size requirement. [RFC 7518, section 3.2](https://datatracker.ietf.org/doc/html/rfc7518#section-3.2)

### Listings

```
GET /api/listings
  Query: { page?, limit?, q?, category?, type?, price_min?, price_max?, distance?, sort? }
  Response: { success, message, data: { listings[], total, page, limit } }

GET /api/listings/search
  Same query and response as the feed. Requires q, trimmed to 1–100 characters.
  Text matches literal substrings in title, description or village. Category accepts comma-separated values.
  Price bounds and distance in km are inclusive. Distance and nearest sorting require a signed-in profile with coordinates.
  Sort values are recent, nearest, price_asc and price_desc. Missing distances and prices sort last.
  Filtering precedes pagination. Each row includes distance (km or null) and comments_count.

GET /api/listings/:id/comments
  Query: { page?, limit? }
  Returns newest threads first, total threads and count of live comments including replies.
  Deleted parents with live replies retain a placeholder with null author, user_id and content.

GET /api/comments/:id/replies
  Query: { page?, limit? }
  Returns one level of replies, oldest first.

POST /api/listings/:id/comments
POST /api/comments/:id/replies
  Authentication required. Body: { content } trimmed to 1–500 characters.
  New comments and replies require an active listing.

DELETE /api/comments/:id
  Soft deletion by the author or an administrator listed in ADMIN_USER_IDS.

GET /api/listings/:id/interested
  Returns count, users (id and full_name) and interested for the authenticated viewer.
POST /api/listings/:id/interested
DELETE /api/listings/:id/interested
  Authenticated, idempotent changes. Only non-owners can mark interest on active listings.

GET /api/listings/:id
  Response: { success, message, data: { listing } }

POST /api/listings
  Headers: { Authorization: Bearer <token> }
  Body: { title, description?, category, listing_type, quantity?, unit?, price?, price_unit?, price_negotiable?, images[]?, village_name, latitude?, longitude? }
  JSON accepts up to five existing image URLs. For new photos, send multipart/form-data with the same text fields and repeat the images file field up to five times. Send price_negotiable as true or false.
  The server stores listing photos in upload order and removes them when the owner deletes the listing. Existing URL references remain shared.
  Response (201): { success, message, data: { listing } }

PUT /api/listings/:id
  Headers: { Authorization: Bearer <token> }
  Body: { title?, description?, category?, listing_type?, quantity?, unit?, price?, price_unit?, price_negotiable?, village_name?, latitude?, longitude?, status? }
  Response: { success, message, data: { listing } }

DELETE /api/listings/:id
  Headers: { Authorization: Bearer <token> }
  Response: { success, message, data: null }

GET /api/users/:id/listings
  Response: { success, message, data: listings[] }
```

The feed is paginated in SQLite and ordered newest first, with active, non-deleted listings only. Page and limit default to 1 and 20; limit accepts up to 100. Detail and user-listings queries include non-deleted listings in any status. Creating a listing requires a complete profile and assigns ownership from the JWT. Only the owner may change or delete a listing. Malformed IDs, invalid bodies, invalid pagination and status transitions return HTTP 400, missing or invalid authentication returns 401, incomplete posting profiles and ownership violations return 403, and missing or deleted listings return 404. Search and filtering are scheduled in Module 6. Listing image file handling is scheduled in task 5.3.

### Users

```
GET /api/users/:id
  Response: { success, message, data: public_profile }

PUT /api/users/:id
  Headers: { Authorization: Bearer <token> }
  Body: { full_name?, bio?, village_name?, latitude?, longitude? }
  Response: { success, message, data: owner_profile }

POST /api/users/:id/profile-picture
  Headers: { Authorization: Bearer <token> }
  Body: multipart/form-data, one image file in the image field
  Response (201): { success, message, data: owner_profile }

GET /api/users/:id/listings
  Response: { success, message, data: listings[] }
```

Public profiles expose the ID, name, village, bio, picture URL, verification status, completion status and creation date. Private account details are available to the owner through `GET /api/auth/me` or authenticated update responses. Invalid user IDs return HTTP 400 and missing or inactive users return HTTP 404. Both profile edit endpoints check that the authenticated account owns the requested profile before processing its body or image upload. The picture endpoint uses the existing local upload directory and 5 MB file limit, returns the updated owner profile with a relative `/uploads/` URL, and removes the new file if the profile database write fails. Resolve relative image URLs against the API origin. The user-listings endpoint returns the selected user's non-deleted listings.

The frontend `useUser` hook subscribes to a shared, in-memory public profile and listings cache using `userService`. Each cached user is fresh for 60 seconds, with concurrent reads sharing one request pair. Successful profile edits and photo uploads invalidate that user's cached data and abort older requests. `useProfile` uses the authenticated account for private details and server-confirmed updates. Current-account refreshes detect changes to public data and invalidate stale entries.

### Image Uploads

```
POST /api/uploads
  Headers: { Authorization: Bearer <token> }
  Body: multipart/form-data, one to five files in the images field
  Response (201): { success, message, data: [image_url, ...] }
```

All three image upload endpoints use Multer with bounded in-memory uploads and Sharp to verify the actual format, decode pixel data, correct JPEG orientation and re-encode images without unnecessary metadata. JPEG, PNG, WebP and GIF are accepted, with a maximum of 5 MB per image and 25 megapixels across all frames. The local storage service validates the entire batch before publishing files in `UPLOAD_DIR`, uses unique filenames, and cleans up new files if storage, listing creation or the associated profile update fails. This follows the image content validation and filename guidance in the [OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).

Images are served at relative `/uploads/` URLs. The frontend `resolveImageUrl` helper resolves these URLs using `VITE_API_URL`. Existing absolute image URLs are preserved.

### Conversations & Messages

All routes require authentication. Only the two participants can access a conversation or join its socket room. Messages are stored before broadcasting. A shared request ID prevents duplicates when a socket send falls back to HTTP.

```
GET /api/conversations
  Headers: { Authorization: Bearer <token> }
  Response: { conversations[], total, page, limit }

GET /api/conversations/:id
  Response: { conversation, messages[], total, page, limit, has_more }

GET /api/conversations/:id/messages
  Query: { page, limit, before? }
  Response: { messages[], total, page, limit, has_more }
  Newest first. Use the oldest displayed message ID as before to load earlier messages.

POST /api/conversations/:id/send-message
  Body: { content, request_id? }
  Response: { message }

POST /api/conversations/:id/mark-seen
  Headers: { Authorization: Bearer <token> }
  Body: { message_ids? }
  Response: { conversation_id, message_ids, seen_at }

POST /api/conversations/listing/:listing_id
  Headers: { Authorization: Bearer <token> }
  Response: { conversation }

DELETE /api/conversations/:id
  Hides history through the latest message for the requester only.
```

Inactive, sold, expired and deleted listings have read-only conversations. A new message after per-user deletion makes the conversation visible again without restoring hidden history.

---

## Directory Structure

```
mandi/
├── client/                      # Frontend (React)
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Auth/
│   │   │   ├── Listings/
│   │   │   ├── Chat/
│   │   │   └── Common/
│   │   ├── pages/
│   │   │   ├── AuthPage.jsx
│   │   │   ├── HomePage.jsx
│   │   │   ├── ListingDetailPage.jsx
│   │   │   ├── ChatPage.jsx
│   │   │   └── ProfilePage.jsx
│   │   ├── hooks/
│   │   │   ├── useAuth.js
│   │   │   ├── useSocket.js
│   │   │   └── useListings.js
│   │   ├── services/
│   │   │   ├── api.js
│   │   │   └── socket.js
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── package.json
│
├── server/                      # Backend (Node.js/Express)
│   ├── src/
│   │   ├── routes/
│   │   │   ├── auth.js
│   │   │   ├── listings.js
│   │   │   ├── users.js
│   │   │   └── conversations.js
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── listingController.js
│   │   │   ├── userController.js
│   │   │   └── messageController.js
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   ├── Listing.js
│   │   │   ├── Message.js
│   │   │   └── Conversation.js
│   │   ├── middleware/
│   │   │   ├── auth.js
│   │   │   ├── errorHandler.js
│   │   │   └── validation.js
│   │   ├── services/
│   │   │   ├── jwtService.js
│   │   │   └── socketService.js
│   │   ├── socket/
│   │   │   └── chatHandlers.js
│   │   ├── config/
│   │   │   └── database.js
│   │   ├── app.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
│
├── docs/
│   ├── ARCHITECTURE.md           # This file
│   ├── WORKFLOW.md
│   ├── DESIGN.md
│   └── database-migrations/
│
├── docker-compose.yml
├── Dockerfile
├── README.md
├── .gitignore
└── package.json
```

---

## Deployment Strategy

### Local Development

```bash
# Use docker-compose for PostgreSQL
docker-compose up -d

# Start backend server
cd server && npm run dev

# Start frontend server (in another terminal)
cd client && npm run dev
```

### Production Deployment

**Backend & WebSocket Server:**
- Deploy on AWS EC2 / Railway / Render
- Use environment variables for sensitive data
- Enable HTTPS/SSL
- Configure CORS for frontend domain

**Database:**
- PostgreSQL on AWS RDS / Railway
- Regular backups enabled
- Connection pooling configured

**Frontend:**
- Deploy on Vercel / Netlify / AWS S3 + CloudFront
- Enable CDN for faster asset delivery

---

## Security Considerations

1. **Authentication:** JWT tokens with expiration
2. **Password validation:** Registration requires at least 8 characters.
3. **Database:** SQL parameterized queries to prevent SQL injection
4. **CORS:** Restricted to frontend domain
5. **Input Validation:** Server-side validation on all endpoints
6. **HTTPS:** All communications encrypted
7. **Password Hashing:** bcrypt with salt rounds

---

## Performance Optimization

1. **Database Indexing:** Indexes on frequently queried columns
2. **Pagination:** Limit results per page (default 20)
3. **Caching:** Redis for session data (future)
4. **Image Optimization:** Compress and serve resized images
5. **WebSocket Rooms:** Efficient message broadcasting per conversation

---

## Scalability Path

### Phase 1 (MVP): 1-2 villages, ~500 users
- Single PostgreSQL instance
- Basic WebSocket server
- Simple authentication

### Phase 2: 5-10 villages, ~5000 users
- Connection pooling
- Redis for caching
- Message queue (Bull/RabbitMQ) for async tasks

### Phase 3: State-wide expansion, ~50000+ users
- Database replication & sharding
- Load balancer
- Microservices architecture
- Global CDN

---

## Error Handling

All API responses follow this format:

```json
{
  "success": true/false,
  "message": "Human-readable message",
  "data": { /* response data */ },
  "error": { /* error details if applicable */ }
}
```

---

## Future Enhancements

- [ ] Payment integration (Stripe / PayU)
- [ ] Transaction history & ratings
- [ ] Mobile app (React Native)
- [ ] WhatsApp integration for messages
- [ ] Regional language support
- [ ] Offline-first capabilities
- [ ] Image recognition for product categorization
- [ ] Recommendation engine based on user history
