# LNF (FindIt) — Universal Lost & Found Recovery Network

A full-stack Lost & Found management platform built as a TypeScript monorepo with **Next.js 16**, **NestJS 10**, **TypeORM**, and **Socket.IO**. LNF connects people who have lost items with finders and organizations through weighted matching, privacy-preserving image previews, structured ownership verification, smart QR tags, interactive maps, and real-time messaging.

---

## Table of Contents

- [Features](#features)
- [Architecture & Tech Stack](#architecture--tech-stack)
- [Monorepo Structure](#monorepo-structure)
- [Database Schema](#database-schema)
- [API Overview](#api-overview)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [Deployment](#deployment)

---

## Features

- **Lost & Found Reporting**: Report lost items (brand, model, serial number, reward amount, approximate time, coordinates) and found items (storage location: personal, authority, or organization desk).
- **Privacy-Preserving Found Item Previews**: Uploaded found-item photos are processed via `sharp` into grayscale-inverted (negative) public previews while keeping original images private until ownership is verified.
- **Automated Weighted Matching Engine**:
  - Scores lost vs. found items across **Category (30%)**, **Text Similarity (25%)**, **Color (15%)**, **Brand (15%)**, and **Haversine Location Proximity (15%)**.
  - Runs automatically every 10 minutes via `@nestjs/schedule` cron jobs, plus on-demand user scans (`POST /api/matches/scan`).
- **Structured Ownership Verification & Claims**:
  - Claimants answer **8 mandatory verification questions** plus up to **5 finder-defined custom questions** (maximum 3 claim attempts per user per item).
  - Generates an advisory keyword-overlap confidence score (0–100) for the finder without auto-approving or auto-rejecting.
  - Contact information between claimant and finder is revealed only after claim approval.
  - Supports evidence attachments (`invoice`, `warranty`, `photo`, `other`) via the claims module.
- **Dual-Engine Interactive Maps**: Switch between **Google Maps** (with dark/roadmap/satellite styles) and **OpenStreetMap / Leaflet** with Nominatim geocoding for browsing lost/found item locations.
- **Smart QR Tags**: Generate, activate, and deactivate QR tags for personal belongings; public scans (`GET /api/qr/scan/:code`) record scan coordinates and notify the owner.
- **Real-Time Chat & Notifications**: Socket.IO `/chat` gateway with JWT authentication, online presence tracking, read receipts, and typing indicators alongside persistent in-app notifications.
- **Multi-Tenant Organizations & Admin**: Organization support (`university`, `corporate`, `airport`, `railway`, `mall`, `government`), role-based access control (`user`, `org_admin`, `super_admin`), analytics (overview, categories, time series, location heatmap), and reputation badges/leaderboards.
- **Security Hardening**: Helmet CSP/HSTS headers, `hpp` parameter pollution protection, strict `ValidationPipe`, per-route throttling, bcrypt password hashing, JWT access/refresh rotation, Google OAuth, Google reCAPTCHA verification, and Supabase Row Level Security (`enable-rls.sql`).

---

## Architecture & Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Monorepo** | npm Workspaces, Turborepo (`^2.3.0`), TypeScript (`^5.6.0`) |
| **Frontend (`@findit/web`)** | Next.js `16.2.9` (App Router), React `19.2.4`, Tailwind CSS `v4`, Zustand, TanStack React Query, React Hook Form + Zod, Framer Motion, Recharts, Lucide React, Sonner |
| **Maps & Auth UI** | Google Maps API, Leaflet / `react-leaflet`, `@react-oauth/google`, `react-google-recaptcha`, `qrcode.react` |
| **Backend (`@findit/api`)** | NestJS `10.4`, TypeORM `0.3.20`, Passport (JWT, Local, Google OAuth 2.0), Socket.IO `4.8`, Swagger (`@nestjs/swagger`), `sharp`, `qrcode`, `nodemailer`, `joi` |
| **Database** | PostgreSQL (e.g., Supabase via `DATABASE_URL` or discrete `DATABASE_*` vars) with automatic SQLite (`database.sqlite`) fallback in development |

---

## Monorepo Structure

```text
LNF/
├── apps/
│   ├── api/                        # NestJS backend API (@findit/api)
│   │   └── src/
│   │       ├── database/           # TypeORM data-source, entities, Supabase RLS SQL
│   │       └── modules/            # Feature modules:
│   │           ├── admin/          # User & platform administration
│   │           ├── analytics/      # Overview, category, timeseries, heatmap stats
│   │           ├── auth/           # JWT, Google OAuth, reCAPTCHA, password reset
│   │           ├── chat/           # REST + Socket.IO real-time messaging
│   │           ├── claims/         # Claims & claim evidence attachments
│   │           ├── email/          # Nodemailer SMTP password reset emails
│   │           ├── items/          # Lost & found item CRUD
│   │           ├── matching/       # Weighted matching engine + 10-min cron job
│   │           ├── notifications/  # User notifications & unread counts
│   │           ├── organizations/  # Multi-tenant organization management
│   │           ├── qr/             # QR smart tag creation & public scan endpoint
│   │           ├── reputation/     # Badges & leaderboards
│   │           ├── search/         # Multi-criteria & geo-radius search
│   │           ├── uploads/        # Image uploads & sharp negative-preview pipeline
│   │           ├── users/          # User profiles & leaderboards
│   │           └── verification/   # Q&A ownership verification & claim review
│   └── web/                        # Next.js 16 frontend (@findit/web)
│       └── src/
│           ├── app/                # App Router pages (landing, auth, dashboard/*)
│           ├── components/         # InteractiveMap, GoogleInteractiveMap, UI & providers
│           ├── lib/                # Axios API client, geocoding, Google Maps loader
│           └── stores/             # Zustand auth store
├── packages/
│   └── shared-types/               # Shared TypeScript interfaces & enums (@findit/shared-types)
├── .env.example                    # Example environment configuration
├── render.yaml                     # Render deployment blueprint (lnf-api & lnf-web)
├── turbo.json                      # Turborepo pipeline configuration
└── package.json                    # Root workspace scripts
```

---

## Database Schema

Core TypeORM entities in `apps/api/src/database/entities/`:

- `users` — Accounts, roles (`user`, `org_admin`, `super_admin`), reputation points, Google OAuth IDs, password reset tokens
- `lost_items` & `found_items` — Item metadata, categories, coordinates, status, storage type
- `item_images` — Original image URLs and processed public `previewUrl`s
- `matches` — Candidate pairs with `matchScore`, `confidence`, and `scoreBreakdown`
- `found_item_claims` & `custom_verification_questions` — Ownership Q&A claims, advisory `confidenceScore`, attempt counters, and review status
- `claims` & `claim_evidence` — General claims and supporting documents
- `conversations` & `messages` — Direct chat threads and message history
- `notifications` — In-app alerts with `actionUrl` and metadata
- `qr_tags` — Unique QR codes with scan timestamps and coordinates
- `organizations`, `user_badges`, `audit_log` — Multi-tenancy, gamification, and audit trails

For Supabase/PostgreSQL deployments, apply `apps/api/src/database/enable-rls.sql` to enable Row Level Security across all public tables.

---

## API Overview

All backend routes are served under the `/api` global prefix (default port `3001`). In non-production environments, interactive Swagger documentation is available at `/api/docs`.

| Prefix | Purpose |
| :--- | :--- |
| `GET /api/health` | Service health check |
| `/api/auth` | Register, login, refresh, Google OAuth, logout, profile, forgot/reset password |
| `/api/users` | Current user profile & reputation leaderboard |
| `/api/lost-items` | Report, list, filter, and manage lost items |
| `/api/found-items` | Report, list, update, and attach images to found items |
| `/api/search` | Search lost/found items by keyword, category, attributes, dates, and radius |
| `/api/matches` | View, confirm, dismiss, scan, or generate demo matches |
| `/api/verification` | Mandatory/custom questions, submit claims, review claims, reveal contact info |
| `/api/claims` | Claims management and evidence upload |
| `/api/uploads` | Upload images (`POST /api/uploads/found-item-image`) & serve public previews |
| `/api/chat` | Conversations, messages, unread count (+ Socket.IO `/chat` namespace) |
| `/api/notifications` | Fetch notifications, unread count, mark read |
| `/api/qr` | Create/manage personal QR tags and public `GET /api/qr/scan/:code` |
| `/api/organizations` | List and manage organizations |
| `/api/reputation` | User badges and leaderboards |
| `/api/analytics` | Overview stats, category breakdown, time series, heatmap, top contributors |
| `/api/admin` | Super-admin user management & platform stats |

---

## Getting Started

### Prerequisites

- **Node.js** `>= 20.0.0`
- **npm** `10.x`
- *(Optional)* PostgreSQL database (defaults to local SQLite `database.sqlite` in development if `DATABASE_URL` and `DATABASE_HOST` are not set)

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/prudhvi916476/LNF---Lost-and-found-management-system.git
   cd LNF---Lost-and-found-management-system
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Configure environment variables**

   Create environment files for the API (`apps/api/.env`) and web app (`apps/web/.env.local`) using `.env.example` as a reference. At minimum, `JWT_SECRET` and `JWT_REFRESH_SECRET` are required for the API to start.

4. **Build shared types**

   ```bash
   npm run build --workspace=@findit/shared-types
   ```

5. **Run in development mode**

   ```bash
   npm run dev
   ```

   - **Web App**: `http://localhost:3000`
   - **API Server**: `http://localhost:3001/api`
   - **Swagger Docs** (dev only): `http://localhost:3001/api/docs`

---

## Environment Variables

### Backend (`apps/api/.env`)

| Variable | Required | Description |
| :--- | :--- | :--- |
| `JWT_SECRET` | Yes | Secret for signing access tokens |
| `JWT_REFRESH_SECRET` | Yes | Secret for signing refresh tokens |
| `JWT_EXPIRES_IN` | No | Access token TTL (default: `15m`) |
| `JWT_REFRESH_EXPIRES_IN` | No | Refresh token TTL (default: `7d`) |
| `PORT` | No | API port (default: `3001`) |
| `NODE_ENV` | No | `development`, `production`, or `test` |
| `FRONTEND_URL` | No | Allowed CORS origin (default: `http://localhost:3000`) |
| `DATABASE_URL` | No | PostgreSQL connection URI (falls back to SQLite in dev if unset) |
| `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD` | No | Alternative discrete PostgreSQL connection settings |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | No | Google OAuth 2.0 credentials |
| `RECAPTCHA_SECRET_KEY` | No | Google reCAPTCHA server-side verification key |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL` | No | SMTP config for password reset emails (logs reset link in console if omitted) |

### Frontend (`apps/web/.env.local`)

| Variable | Description |
| :--- | :--- |
| `NEXT_PUBLIC_API_URL` | Backend base URL (e.g., `http://localhost:3001`) |
| `NEXT_PUBLIC_WS_URL` | WebSocket base URL (e.g., `ws://localhost:3001`) |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Google OAuth Client ID |
| `NEXT_PUBLIC_GOOGLE_MAPS_KEY` | Google Maps JavaScript API key (optional; OpenStreetMap/Leaflet works without a key) |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | Google reCAPTCHA site key |

---

## Available Scripts

From the repository root:

```bash
npm run dev         # Start all apps in development mode via Turborepo
npm run build       # Build all workspaces
npm run typecheck   # Run TypeScript typechecking across workspaces
npm run lint        # Run linting via Turborepo
npm run format      # Format codebase with Prettier
npm run db:migrate  # Run TypeORM migrations (apps/api)
npm run db:seed     # Run database seed script (apps/api)
```

---

## Deployment

The repository includes a [`render.yaml`](./render.yaml) Render Blueprint that provisions two web services:

1. **`lnf-api`**: Builds `@findit/shared-types` and `@findit/api`, runs `node apps/api/dist/main.js`, and exposes `/api/health`.
2. **`lnf-web`**: Builds `@findit/shared-types` and `@findit/web`, and runs `npm run start --workspace=@findit/web`.
