# EventHub — Event Management & Registration Platform

EventHub is a full-stack MERN platform where organizations sign up, create events, design custom no-code public landing pages, build dynamic registration forms, manage free ticket categories with concurrency-safe capacity limits, publish shareable event links, and track/export participants from an organizer dashboard.

---

## Tech Stack & Architectural Decisions

| Layer | Technology | Why Chosen |
| --- | --- | --- |
| **Backend** | Node.js 20+, Express 4 (ESM) | Lightweight, mature middleware ecosystem (`helmet`, `express-rate-limit`, `express-mongo-sanitize`, `hpp`), clean async REST routing. |
| **Database** | MongoDB + Mongoose 8 | **Why MongoDB:** Event landing page configs (nested themes, hero, dynamic section array with polymorphic content) and dynamic `formFields[]` schemas map naturally to JSON documents without rigid EAV join tables. Atomic `findOneAndUpdate` + `$expr` guarantees zero overselling under concurrency. |
| **Validation** | Zod (server + client) | Single-source validation rules mirrored across frontend & backend; `.strict()` prevents mass assignment; runtime dynamic schema generation from `event.formFields`. |
| **Auth** | JWT in `httpOnly` `SameSite` cookie + `bcrypt` (cost 12) | `httpOnly` protects session tokens from XSS; `bcrypt` cost 12 provides strong offline brute-force resistance. |
| **Uploads** | Multer 2 (memory) + Cloudinary / Local Disk fallback | Memory storage enables magic-byte inspection before writing anywhere; `STORAGE_DRIVER` toggles seamlessly between local dev disk and Cloudinary CDN. |
| **Email** | Nodemailer (SMTP) | Works with Mailtrap / Gmail sandbox; HTML template escapes all user values; dispatched asynchronously after DB commit. |
| **Frontend** | React 18, Vite, Tailwind CSS, React Router v6 | Fast DX, responsive 8px utility design system with optional dashboard dark mode. |
| **State & Forms** | TanStack Query v5, React Hook Form, Axios | Clean server-state caching/invalidation, instant field-level validation, and centralized 401/error mapping. |
| **Bonus Libs** | `@dnd-kit`, `recharts`, `qrcode` + `pdfkit`, `qrcode.react`, `jest` + `supertest` + `mongodb-memory-server` | Drag-and-drop reordering, registrations-over-time charts, downloadable QR PDF passes, and automated concurrency/security integration tests. |

---

## Features Completed

- **Organization Auth & Profile**: Sign up (with logo upload), login, logout, profile edit, password change, `isActive` enforcement across active sessions.
- **Events & Ticket Categories**: 6-step Create Event Wizard (resumable draft), Events list with search/status filter, unique slug generator with collision retry + reserved-word guard, publish readiness checklist, ticket categories CRUD with reorder & capacity guards.
- **No-Code Landing Page Builder**: Split-screen editor + live preview (`mobile` / `tablet` / `desktop`), 3 templates (`Modern Hero`, `Minimal Classic`, `Bold Gradient`), theme color pickers & Google Fonts with auto-contrast foreground text, 8 section types (`about`, `schedule`, `speakers`, `sponsors`, `venue`, `faqs`, `contact`, `custom`), `@dnd-kit` drag-and-drop + keyboard/button reorder, debounced autosave (`Saved / Saving… / Failed`), unsaved-changes guard, and authenticated Draft Preview route.
- **Dynamic Registration Form Engine**: 10 field types (`text`, `textarea`, `email`, `phone`, `number`, `select`, `radio`, `checkbox`, `date`, `file`), locked core fields, snapshot preservation on historical registrations, type-change lock after registrations exist, runtime server Zod schema builder + identical `<DynamicForm />` client renderer.
- **Concurrency-Safe Registration & Confirmation**: Atomic 3-step seat reservation (MongoDB transaction when replica set available, compensating decrement fallback on standalone MongoDB), duplicate email protection, idempotency key support, honeypot + rate limiting, async HTML confirmation email + resend, confirmation page with `.ics` calendar export and **QR PDF ticket download**.
- **Dashboard, Analytics & CSV Export**: Summary cards, Upcoming/Past tabs, 14-day aggregation chart (zero-filled missing days), participant search/filter/sort/drawer, atomic cancellation (frees seat), and streaming UTF-8 BOM CSV export with formula-injection neutralization.
- **Admin Panel (`/admin`)**: Platform stats, activate/deactivate organizations, take down/restore events with audit reason.
- **Automated Tests**: Jest + Supertest + `mongodb-memory-server` covering auth/deactivation, ownership isolation (404), slug uniqueness, 50-parallel-request capacity race, dynamic validation, and CSV formula injection.

### Skipped / Known Notes
- **Organizer QR Check-in Scanner UI**: Verification works by scanning the QR code on the PDF ticket, which opens the public confirmation page (`/registration/:registrationId`) showing live confirmed/cancelled status. A dedicated camera scanner page was skipped to keep the core flow lean.
- **Windows Native Rollup Addon**: `client/package.json` includes `"overrides": { "rollup": "npm:@rollup/wasm-node@^4.70.1" }` so `vite build` works cleanly even on Windows systems with strict Application Control policies blocking unsigned `.node` binaries.

---

## Data Model (ER Diagram)

```mermaid
erDiagram
  ORGANIZATION ||--o{ EVENT : "owns"
  EVENT ||--o{ TICKET_CATEGORY : "defines"
  EVENT ||--o{ REGISTRATION : "collects"
  TICKET_CATEGORY ||--o{ REGISTRATION : "classifies"

  ORGANIZATION {
    ObjectId _id PK
    string name
    string email UK
    string phone
    string passwordHash
    string logoUrl
    string role "org | admin"
    boolean isActive
  }

  EVENT {
    ObjectId _id PK
    ObjectId organization FK
    string name
    string slug UK
    date date
    string startTime
    string endTime
    string mode "online | offline | hybrid"
    string status "draft | published | unpublished | cancelled"
    boolean registrationsClosed
    number maxRegistrations
    number registrationCount
    boolean isTakenDown
    object landingPage
    array formFields
  }

  TICKET_CATEGORY {
    ObjectId _id PK
    ObjectId event FK
    string name
    number quantity
    number registeredCount
    boolean isActive
    number order
  }

  REGISTRATION {
    ObjectId _id PK
    ObjectId event FK
    ObjectId ticketCategory FK
    string registrationId UK
    map answers
    array answersSnapshot
    string name
    string email
    string phone
    string status "confirmed | cancelled"
    boolean emailSent
  }
```

---

## API Summary (`/api/v1`)

All responses use a consistent JSON envelope: `{ success, data, message, errors[] }`.

| Group | Method & Path | Purpose |
| --- | --- | --- |
| **Health** | `GET /health` | Service & DB connection health |
| **Auth** | `POST /auth/register` | Register org (`multipart/form-data` optional `logo`) |
| **Auth** | `POST /auth/login`, `POST /auth/logout` | Cookie-based login / logout |
| **Auth** | `GET /auth/me`, `PATCH /auth/me`, `PATCH /auth/password` | Current org profile & password update |
| **Dashboard** | `GET /dashboard/summary` | Totals, upcoming/past lists, recent registrations |
| **Events** | `GET /events`, `POST /events` | List org events / create draft event |
| **Events** | `GET /PATCH /DELETE /events/:id` | Get, update, or cascade-delete owned event |
| **Events** | `GET /events/:id/preview` | Authenticated draft/unpublished landing preview |
| **Events** | `POST /DELETE /events/:id/media` | Upload/remove banner, logo, gallery, section images |
| **Events** | `PATCH /events/:id/status` | `publish \| unpublish \| close \| reopen \| cancel` |
| **Events** | `PUT /events/:id/landing-page`, `PUT /events/:id/form` | Save landing page JSON & dynamic form schema |
| **Tickets** | `GET /POST /events/:id/tickets`, `PATCH /DELETE /events/:id/tickets/:ticketId`, `PATCH /events/:id/tickets/reorder` | Ticket categories CRUD & reorder |
| **Participants** | `GET /events/:id/stats` | Aggregation stats + 14-day daily chart |
| **Participants** | `GET /events/:id/registrations`, `GET .../registrations/:regId` | Search, filter, paginate, inspect snapshots |
| **Participants** | `GET /events/:id/registrations/export` | Streaming UTF-8 BOM CSV export |
| **Participants** | `PATCH .../cancel`, `POST .../resend-email` | Free seat atomically / resend HTML email |
| **Public** | `GET /public/events/:slug` | Published event + effective remaining seats + state |
| **Public** | `POST /public/events/:slug/register` | Atomic registration (JSON or multipart) |
| **Public** | `GET /public/registrations/:registrationId` | Single registration confirmation summary |
| **Public** | `GET /public/registrations/:registrationId/ticket` | Downloadable PDF ticket with QR code |
| **Admin** | `GET /admin/stats`, `GET /admin/organizations`, `PATCH /admin/organizations/:id/active`, `GET /admin/events`, `PATCH /admin/events/:id/takedown` | Platform moderation (admin role only) |

---

## Local Setup

### 1. Prerequisites
- Node.js **20+**
- MongoDB running locally (`mongodb://localhost:27017/eventhub`) or MongoDB Atlas URI

### 2. Install & Configure
```bash
# Server
cd server
cp .env.example .env
# Edit server/.env and set MONGO_URI and JWT_SECRET (min 16 chars)
npm install

# Client
cd ../client
cp .env.example .env
npm install
```

### 3. Seed Sample Data (Idempotent)
```bash
cd server
npm run seed
```

### 4. Run Development Servers
In two terminals:
```bash
# Terminal 1 (API on http://localhost:5000)
cd server
npm run dev

# Terminal 2 (Client on http://localhost:5173)
cd client
npm run dev
```

### 5. Run Tests & Linting
```bash
# Server integration & concurrency tests
cd server
npm test
npm run lint

# Client lint & production build
cd ../client
npm run lint
npm run build
```

---

## Test Credentials (from `npm run seed`)

| Role | Email | Password |
| --- | --- | --- |
| **Demo Organization** | `demo@eventhub.local` | `DemoPass123!` |
| **Platform Admin** | `admin@eventhub.local` | `AdminPass123!` |

Published sample event: `http://localhost:5173/event/tech-summit-2026`

---

## Assumptions

1. **Timezones**: Event dates/times and registration windows are stored as UTC ISO timestamps (`startTime`/`endTime` in UTC `HH:mm`) and displayed clearly in UTC on event headers and local browser time in dashboards/inputs.
2. **One Registration Per Email Per Event**: Enforced via unique compound index `{ event: 1, email: 1 }`. Even if a registration is cancelled, that email remains blocked from duplicate registration for the same event to simplify audit history.
3. **Phone Format**: Accepts E.164 international numbers (`+` optional, 7–15 digits) and 10-digit Indian mobile numbers starting with `6–9` after stripping spaces/hyphens.
4. **Free Tickets Only**: No payment gateway is integrated; all ticket categories are free passes.
5. **Cancellation**: Organizers cancel registrations (`status: 'cancelled'`) rather than deleting records, preserving audit trails while atomically freeing the seat.
6. **Transactions vs Standalone MongoDB**: Uses multi-document MongoDB transactions automatically when connected to a replica set (Atlas) and falls back cleanly to conditional atomic increments + compensating decrements on standalone local MongoDB.

---

## Security & Deployment Notes

- **Tenant Isolation**: `ownership` middleware checks `event.organization === req.user.id` and responds with `404` (not `403`) on mismatch so unowned event IDs cannot be enumerated.
- **XSS & Formula Injection**: All text inputs are sanitized with `sanitize-html`; React renders escaped text without unsanitized `dangerouslySetInnerHTML`; CSV cells starting with `=`, `+`, `-`, `@`, tab, or CR are prefixed with `'`.
- **Upload Safety**: Images are buffered in memory, verified against JPEG/PNG/WebP/GIF **magic bytes**, capped at 2 MB (logo) / 5 MB (banner), and saved under UUID filenames.
- **Netlify + Render deployment**: The root `netlify.toml` sets the base directory to `client`, runs `npm run build`, publishes `dist` (therefore `client/dist`), rewrites React Router routes to `index.html`, and sets `VITE_API_URL=https://event-management-sxai.onrender.com/api/v1`. On Render, set `NODE_ENV=production`, `CLIENT_URL=https://eventmanagehub.netlify.app`, `COOKIE_SAMESITE=none`, and `JWT_EXPIRES_IN=30d`; production cookies are marked `Secure` by the server and auth sessions last 30 days. The API must allow credentialed requests from the exact Netlify origin.
- **Cross-Origin Deployment (Vercel + Render/Railway)**:
  - Host API on Render/Railway (`NODE_ENV=production`, `CLIENT_URL=https://your-app.vercel.app`, `COOKIE_SAMESITE=none`, `STORAGE_DRIVER=cloudinary`).
  - Host client on Vercel (`VITE_API_URL=https://your-api.onrender.com/api/v1`).
  - `app.set('trust proxy', 1)` ensures `express-rate-limit` and secure cookies work behind reverse proxies.

---

## Interview Prep

1. **How do you prevent overselling when 50 users click Register at the exact same millisecond?**
   We never read-then-write in JavaScript. Instead, we run conditional atomic `findOneAndUpdate` queries with `$expr: { $lt: ['$registeredCount', '$quantity'] }` on `TicketCategory` and `$expr: { $lt: ['$registrationCount', '$maxRegistrations'] }` on `Event`. If Step 2 or Step 3 fails, we run inside a MongoDB transaction (replica set) or execute compensating `$inc: -1` rollbacks (standalone).
2. **Why store `answersSnapshot` on `Registration` if `Event.formFields` already exists?**
   If an organizer renames, reorders, or removes a custom field after collecting registrations, reading raw `answers[fieldId]` against the current `formFields` would orphan or mislabel historical data. Snapshots preserve `{ fieldId, label, type, value }` at submission time.
3. **Why return `404` instead of `403` when Org B requests Org A's event?**
   Returning `403 Forbidden` confirms that the resource ID exists in the database. Returning `404 Not Found` hides resource existence across tenants.
4. **How does dynamic form validation stay consistent between React and Express?**
   Both `client/src/lib/validators.js` and `server/src/validators/dynamicFormValidator.js` compile a Zod schema at runtime from the exact same `event.formFields` JSON array, and the server uses `.strict()` to reject unknown field IDs.
5. **Why send confirmation emails asynchronously after the DB commit?**
   SMTP servers can take seconds or fail intermittently. Decoupling email dispatch via `setImmediate` after commit keeps registration latency low, prevents email outages from rolling back valid seats, and tracks `emailSent` so organizers can retry later.
