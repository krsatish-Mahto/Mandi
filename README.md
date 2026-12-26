# Mandi

**Connect local buyers and sellers, reducing unnecessary travel and the uncertainty of finding products at weekly markets.**

---

## The Problem

In rural villages across India, weekly markets (mandis/haat) are the lifeline for commerce. Farmers, livestock raisers, and small producers travel hours—sometimes 10-20 km—to reach these markets, investing time, money, and effort into transport.

Yet, every week, the same frustration repeats:

- **Sellers arrive** with their produce or animals, only to find buyers unwilling to pay fair prices. They spend fuel money, time away from home, and effort transporting goods—all for a loss or nothing.
- **Buyers travel** the same distance searching for specific items (a healthy milking cow, particular seeds, fresh vegetables), only to find them unavailable that day.
- **Neighbors miss opportunities** to trade with each other because they don't know what's available. A farmer in Village A sells to the mandi middleman, while a buyer from Village A—just 2 km away—travels 15 km to buy the same item from someone else.

The result: **wasted money, wasted time, wasted opportunity.**

---

## The Solution: Mandi

Mandi is a hyperlocal digital marketplace that connects buyers and sellers within and across nearby villages *before* they travel to the weekly market.

### How It Works

1. **List Locally** — Sellers post products they have available (vegetables, grains, livestock, seeds, tools) or what they're looking to buy.
2. **Discover Nearby** — Buyers browse listings filtered by village, distance (2 km, 5 km, 10 km), and category.
3. **Connect Directly** — Buyers and sellers communicate directly via phone/chat to negotiate price, confirm availability, and arrange pickup or delivery locally.
4. **Save Time & Money** — No unnecessary travel. No middlemen. No surprises.

---

## Key Features

📍 **Local Village Listings**
See products available for sale or wanted within your village and nearby areas. Search by distance, category, and village name.

🔄 **Buy & Sell Listings**
Users can post products they want to sell *and* items they're looking to buy. Create multiple listings, update availability, and manage your profile.

💬 **Direct Communication & Price Negotiation**
Contact sellers/buyers directly via phone or in-app chat. Discuss prices, quantity, condition, and availability without intermediaries.

🐐 **Diverse Categories**
- Produce & Crops (vegetables, grains, fruits, fodder)
- Livestock & Animals (cows, buffaloes, goats, chickens)
- Farm Tools & Services (seeds, fertilizers, equipment rental)
- Local Services (tractor rent, transportation, farm labor)

🌍 **Simple, Village-First Design**
Built for users with varying tech comfort levels. Clear visuals, easy photo uploads, and optional voice/regional language support.

---

## Tech Stack

- **Frontend:** React, TailwindCSS, Vite
- **Backend:** Node.js, Express
- **Database:** SQLite for the pilot
- **Real-time Communication:** Socket.io / WebSocket
- **Deployment:** Docker, AWS/Railway/Vercel
- **Mobile-First:** Responsive design for low-bandwidth rural areas

---

## Quick Start (Development)

### Prerequisites
- Node.js 24
- npm
- Git

### Setup

```bash
# Clone the repository
git clone https://github.com/yourusername/mandi.git
cd mandi

# Install dependencies
npm ci

# Create environment file
cp .env.example .env

# Seed a demo user and sample listings
npm run seed --workspace=server

# Start the development server
npm run dev
```

In PowerShell, use `Copy-Item .env.example .env` to create the root `.env`. The
backend loads it when you run `npm run dev`. Relative `DB_PATH` values are
resolved from `server/`, so the default database is `server/mandi.db`.
If PowerShell blocks `npm.ps1`, use `npm.cmd` in place of `npm` in these commands.

The frontend runs at `http://localhost:5173` and the API runs at
`http://localhost:5000` by default. Check the API at
`http://localhost:5000/api/health`. If Vite chooses a different port, use the URL
it prints, add that origin to `CORS_ORIGIN`, and restart the backend.
If port 5000 is occupied, set `SERVER_PORT` in the root `.env` and set
`VITE_API_URL` and `VITE_SOCKET_URL` to the new backend URL in `client/.env.local`.

### Backend Setup

From the project root, use `npm run dev:server` to run just the API. It starts on
port `5000` by default. Use `npm run build --workspace=server` and then `npm start`
to run the compiled backend. The API initializes SQLite automatically at `DB_PATH`
and stores uploaded files under `server/uploads/` by default. Set `UPLOAD_DIR`
in the root `.env` to use a different directory. Images are validated and
re-encoded before storage. JPEG, PNG, WebP and GIF images are supported up to
5 MB and 25 megapixels per image, counting all animation frames.

To add sample data to your development SQLite database, run this from the project root.

```powershell
npm run seed --workspace=server
```

The command creates `demo@mandi.example` and two listings, then prints the
generated password for API login. Repeat runs skip the existing demo account.
Save the generated password locally and sign in from the email/password form.
Complete the profile setup page to enter the marketplace.
Your profile displays the seeded SQLite listings. New listings and their photos
are saved through the API. The feed shows active listings in pages of 12.
Search by title, description or village and combine category, type, price and distance filters.
Set optional coordinates under Edit Profile to enable radius filters and nearest sorting.
Listings posted in the saved village include those coordinates publicly.
Use My Listings to edit, pause, resume, mark sold, repost or delete your own listings.
Active listing pages support public comments, one level of replies and interest toggles.
Comment authors can delete their posts. Set ADMIN_USER_IDS to a comma-separated list of
trusted user IDs on the server to allow comment moderation.
Direct Chat opens a private conversation from an active listing. Messages persist across
reloads and show sent and seen receipts. Deleting a conversation hides the existing
history for your account. The other participant keeps their copy.
You can also inspect seeded listings at
`GET /api/users/:id/listings` using the user ID from
`POST /api/auth/login` or `GET /api/auth/me`.

In `server/src/`, `index.ts` starts the HTTP server and applies middleware.
`routes/` maps API endpoints to `controllers/`, `models/` holds shared queries,
and `config/db.ts` supplies one `DatabaseSync` connection per server process.
`services/` contains shared application logic, `middleware/` handles request
processing, and `socket/` initializes Socket.IO.

Run `npm test` from the project root to execute the client cache tests and
backend integration tests.

Run `npm run test:profile` to execute the full profile flow in installed
headless Google Chrome through Playwright Core. The test starts its own API and
Vite instances using temporary SQLite and image storage. Set `MANDI_CHROME_PATH`
to the browser executable if Chrome is installed at a nonstandard location.

JWTs expire after 24 hours by default. For production, set `NODE_ENV=production`
and configure a private, randomly generated `JWT_SECRET` of at least 32 bytes.
Generate a secret locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`
and store it in the deployment environment. The development fallback and the
old example placeholder are rejected in production.

### Backup and restore

Stop all API instances before copying the SQLite file at `DB_PATH` and the
entire `UPLOAD_DIR` into the same dated backup. Include any SQLite sidecar
files beside the database. Relative paths resolve from the server directory.
Keep the backup private and retain the production configuration separately.

Restore into an isolated directory first. Set `DB_PATH` and `UPLOAD_DIR` to
the restored copies and start the API with the matching application version.
Check `/api/health`, sign in with a test account and verify listing images,
chat history and notification read state. For production recovery, stop the
API, preserve the current files, switch both paths to the verified restore
and repeat the checks after restarting.

---

## Project Structure

```
mandi/
├── client/              # Frontend (React)
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   └── utils/
│   └── package.json
├── server/              # Backend (Node.js/Express)
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── socket/
│   └── package.json
├── docs/                # Documentation
│   ├── ARCHITECTURE.md
│   ├── WORKFLOW.md
│   └── DESIGN.md
├── README.md            # This file
├── .env.example         # Environment variables template
└── package.json         # Root package.json
```

---

## Documentation

- **[ARCHITECTURE.md](./ARCHITECTURE.md)** — System design, database schema, API structure, and technical decisions.
- **[WORKFLOW.md](./WORKFLOW.md)** — User workflows, user stories, and interaction flows.
- **[DESIGN.md](./DESIGN.md)** — UI/UX design principles, component library, and wireframes.

---

## How to Contribute

We welcome contributions! Here's how:

1. **Fork** the repository
2. **Create a feature branch** (`git checkout -b feature/your-feature`)
3. **Make your changes** and commit with clear messages
4. **Push** to your fork and **open a Pull Request**

Please read [CONTRIBUTING.md](./CONTRIBUTING.md) for detailed guidelines.

---

## Roadmap

- [ ] MVP: Core listing, search, and messaging features
- [ ] User authentication and profiles
- [ ] Image uploads and product galleries
- [ ] Rating & review system
- [ ] Transaction history and seller ratings
- [ ] Mobile app (React Native)
- [ ] WhatsApp integration for messages
- [ ] Regional language support (Hindi, Tamil, etc.)
- [ ] Offline-first features for low connectivity areas

---

## License

This project is licensed under the [MIT License](./LICENSE).

---

## Questions?

Feel free to open an [issue](https://github.com/yourusername/mandi/issues) or reach out to the maintainers.

**Built with ❤️ for rural communities.**
