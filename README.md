# QR Medallion V2

A full-stack web application for product information retrieval via serial number lookup. Users scan a QR code or enter a serial number to instantly access product details, specifications, installation guides, warranty information, and localized documentation across multiple languages and regional markets.

---

## Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Architecture Summary](#architecture-summary)
- [Prerequisites](#prerequisites)
- [Environment Variables](#environment-variables)
- [Local Development](#local-development)
- [Key Scripts](#key-scripts)
- [Deployment](#deployment)
- [Supported Brands](#supported-brands)

---

## Overview

**Problem Solved**: Traditional product documentation is difficult to access post-purchase. QR Medallion V2 lets manufacturers embed QR codes on physical products that link customers directly to the correct product page — with locale-aware content (English US/CA, French CA) served automatically based on device language and geolocation.

**Core Capabilities**:
- Serial number → SKU/Brand resolution with multi-locale product data
- Cloudinary-powered image gallery with automatic format optimization
- Downloadable installation guides, spec sheets, and warranty documents
- Auth0-protected admin dashboard for managing serial mappings and viewing analytics
- Automated nightly data imports via FTP and on-demand Salsify PIM webhooks
- BazaarVoice review integration (Maax brand)

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite |
| Styling | TailwindCSS, shadcn/ui (Radix UI primitives) |
| Client State | React Context + Hooks |
| Server State | TanStack Query (React Query v5) |
| Routing | Wouter (client), Express.js (server) |
| Backend | Node.js, Express.js, TypeScript |
| Database | PostgreSQL (Neon serverless) |
| ORM | Drizzle ORM + Drizzle Zod |
| Authentication | Auth0 (express-openid-connect) |
| Image CDN | Cloudinary |
| PIM Integration | Salsify (webhooks) |
| FTP Import | basic-ftp |
| Scheduling | node-cron |
| Validation | Zod |
| Build Tool | esbuild (server), Vite (client) |

---

## Architecture Summary

QR Medallion V2 is a **monorepo full-stack application** with a React SPA frontend and an Express.js API backend sharing TypeScript types via a `shared/` package.

```
┌─────────────────────────────────────────────────────┐
│                   Browser / QR Code                  │
└───────────────────────┬─────────────────────────────┘
                        │ HTTP
┌───────────────────────▼─────────────────────────────┐
│              Express.js Server (Port 5000)            │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────┐ │
│  │  API Routes  │  │  Auth0 OIDC  │  │  Vite SSR  │ │
│  └──────┬───────┘  └──────────────┘  └────────────┘ │
│         │                                             │
│  ┌──────▼───────────────────────────────────────┐   │
│  │               Service Layer                   │   │
│  │  productApi │ salsifyParser │ ftpImport        │   │
│  │  scheduler  │ analytics     │ cache            │   │
│  └──────┬───────────────────────────────────────┘   │
└─────────┼───────────────────────────────────────────┘
          │ Drizzle ORM
┌─────────▼────────────┐    ┌──────────────────────────┐
│  Neon PostgreSQL DB   │    │  External Services        │
│                       │    │  - Cloudinary (images)    │
│  serial_mappings      │    │  - Salsify (PIM webhooks) │
│  products             │    │  - Auth0 (OIDC)           │
│  product_assets       │    │  - BazaarVoice (reviews)  │
│  product_documents    │    │  - FTP Server (CSV data)  │
│  products_localized   │    └──────────────────────────┘
│  analytics_events     │
│  webhook_logs         │
│  api_cache            │
└───────────────────────┘
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full system design and data flow.

---

## Prerequisites

- **Node.js** v18 or later
- **npm** v9 or later
- **PostgreSQL** database (Neon serverless recommended)
- Auth0 account with a configured application
- Cloudinary account (for image CDN)

---

## Environment Variables

Copy the example file and populate all required values:

```bash
cp .env.example .env
```

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string (`postgresql://...`) |
| `AUTH0_SECRET` | Yes | Long random string for session encryption |
| `AUTH0_CLIENT_ID` | Yes | Auth0 application Client ID |
| `AUTH0_CLIENT_SECRET` | Yes | Auth0 application Client Secret |
| `AUTH0_ISSUER_BASE_URL` | Yes | Auth0 tenant URL (e.g., `https://your-tenant.auth0.com`) |
| `BASE_URL` | Yes | Public URL of this application (e.g., `https://yourdomain.com`) |
| `SALSIFY_WEBHOOK_KEY` | Yes | Secret key for authenticating Salsify webhook calls |
| `FTP_HOST` | No | FTP server hostname |
| `FTP_USER` | No | FTP username |
| `FTP_PASSWORD` | No | FTP password |
| `FTP_PATH` | No | Remote directory path on FTP server |
| `FTP_FILENAMES` | No | Comma-separated list of CSV filenames to import |
| `NODE_ENV` | No | `development` or `production` (default: `development`) |
| `PORT` | No | HTTP server port (default: `5000`) |

---

## Local Development

### 1. Install Dependencies

```bash
npm install
```

### 2. Set Up the Database

Push the Drizzle schema to your PostgreSQL instance:

```bash
npm run db:push
```

### 3. Start the Development Server

```bash
npm run dev
```

This starts the Express server with `tsx` (TypeScript execution) in watch mode. Vite handles the React frontend with Hot Module Replacement (HMR). Access the app at `http://localhost:5000`.

> **Note**: In development mode, Vite's dev server is embedded within Express — a single port serves both API routes and the frontend.

---

## Key Scripts

| Script | Command | Description |
|---|---|---|
| `dev` | `NODE_ENV=development tsx server/index.ts` | Start development server with HMR |
| `build` | `vite build && esbuild server/index.ts ...` | Build client SPA + bundle server |
| `start` | `NODE_ENV=production node dist/index.js` | Run production build |
| `check` | `tsc` | TypeScript type checking (no emit) |
| `db:push` | `drizzle-kit push` | Apply schema changes to database |

---

## Deployment

### Production Build

```bash
# 1. Build everything
npm run build

# Outputs:
#   dist/public/   → Vite-compiled React SPA (static assets)
#   dist/index.js  → esbuild-bundled Express server

# 2. Start the server
npm start
```

The production server at `dist/index.js` serves the React SPA from `dist/public/` and handles all API routes under `/api/*` and `/admin/*`.

### Database Migrations

```bash
npm run db:push
```

Drizzle Kit introspects `shared/schema.ts` and applies any pending schema changes to the target database.

### Auth0 Configuration

1. Create an **Auth0 Regular Web Application**
2. Set **Allowed Callback URLs**: `https://yourdomain.com/callback`
3. Set **Allowed Logout URLs**: `https://yourdomain.com`
4. Create a **Role** named exactly `QR Medallion Admin`
5. Add a **Post-Login Action** that attaches roles to the ID token under the namespace `https://medallion.americanbathgroup.com/roles`

---

## Supported Brands

The application supports five brands with distinct color themes and contact information, configured in `server/config/brands.ts`:

| Brand Key | Display Name |
|---|---|
| `american_standard` | American Standard |
| `maax` | Maax |
| `bains_ultra` | Bains Ultra |
| `mirolin` | Mirolin |
| `townsquare_media` | Town Square Media |
