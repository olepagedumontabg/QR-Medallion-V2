# Architecture

## Table of Contents

- [System Overview](#system-overview)
- [Monorepo Structure](#monorepo-structure)
- [Frontend Architecture](#frontend-architecture)
- [Backend Architecture](#backend-architecture)
- [Database Design](#database-design)
- [Data Flow Diagrams](#data-flow-diagrams)
- [External Integrations](#external-integrations)
- [Multi-Locale Strategy](#multi-locale-strategy)
- [Authentication & Authorization](#authentication--authorization)
- [Caching Strategy](#caching-strategy)
- [State Management](#state-management)

---

## System Overview

QR Medallion V2 is a **monolithic full-stack application** built on a single Express.js server that simultaneously serves a React SPA and a REST API. This colocation simplifies deployment while preserving a clean client/server separation in the codebase.

The system is **API-first** at its core: the Express backend exposes well-defined REST endpoints consumed by both the React frontend and external systems (Salsify PIM, FTP automation). A shared `schema.ts` file enforces type safety across the full stack via Drizzle ORM and Zod.

```
                        ┌──────────────────────────┐
                        │    Physical Product        │
                        │  (Embedded QR Code Label)  │
                        └────────────┬─────────────┘
                                     │ Scan
                        ┌────────────▼─────────────┐
                        │         Browser           │
                        │  /?serial=12345           │
                        └────────────┬─────────────┘
                                     │ HTTPS
          ┌──────────────────────────▼───────────────────────────────┐
          │                 Express.js Server                          │
          │                                                            │
          │  ┌─────────────────────┐   ┌────────────────────────┐    │
          │  │  Static File Serve  │   │     API Router          │    │
          │  │  dist/public/       │   │  /api/* /admin/*        │    │
          │  └─────────────────────┘   └───────────┬────────────┘    │
          │                                         │                  │
          │  ┌──────────────────────────────────────▼──────────────┐ │
          │  │                    Service Layer                      │ │
          │  │  productApi.ts │ salsifyParser.ts │ ftpImport.ts     │ │
          │  │  scheduler.ts  │ analytics.ts     │ storage.ts       │ │
          │  └──────────────────────────────────────┬──────────────┘ │
          │                                          │                 │
          │  ┌───────────────────────────────────────▼─────────────┐ │
          │  │              Drizzle ORM (db.ts)                     │ │
          │  └───────────────────────────────────────┬─────────────┘ │
          └────────────────────────────────────────── ┼ ─────────────┘
                                                       │ TLS
          ┌────────────────────────────────────────────▼─────────────┐
          │                  Neon PostgreSQL                           │
          │           (Serverless, connection pooling)                 │
          └───────────────────────────────────────────────────────────┘
```

---

## Monorepo Structure

```
QR-Medallion-V2/
├── client/          # React 18 SPA (Vite)
│   └── src/
│       ├── components/
│       ├── hooks/
│       ├── lib/
│       └── pages/
├── server/          # Express.js backend (Node.js)
│   ├── services/
│   ├── config/
│   ├── index.ts
│   ├── routes.ts
│   ├── db.ts
│   └── storage.ts
└── shared/          # Shared types between client & server
    └── schema.ts    # Drizzle schema + Zod validators
```

**Path Aliases** (configured in `tsconfig.json`):

| Alias | Resolves To |
|---|---|
| `@/*` | `client/src/*` |
| `@shared/*` | `shared/*` |

---

## Frontend Architecture

The React frontend is a **Single Page Application** with client-side routing via Wouter. It is entirely statically bundled by Vite and served from `dist/public/` by Express in production.

### Component Tree

```
App.tsx
├── QueryClientProvider        # TanStack Query global cache
├── TooltipProvider            # Radix UI tooltip context
├── LocaleProvider             # Locale context (useLocale hook)
├── Router (Wouter)
│   ├── "/" → HomePage
│   │   └── SerialLookup      # Input form → navigates to /:serial
│   ├── "/:serialNumber" → ProductPage
│   │   └── ProductDetail     # Full product display
│   │       ├── LocaleSelector
│   │       ├── ImageGallery
│   │       ├── SpecificationsTable
│   │       ├── FeaturesList
│   │       ├── DownloadSection
│   │       └── BazaarVoice   (Maax brand only)
│   ├── "/admin" → AdminPage  # Auth0-protected
│   └── "*" → NotFound
└── Toaster                    # Global toast notifications
```

### Rendering Strategy

- **Client-Side Rendering (CSR)**: All pages are rendered in the browser. The server delivers the SPA shell (`index.html`) and data is fetched via REST API calls.
- **No SSR**: Express does not render React — it only serves the built static files and API responses.
- **TanStack Query** manages all async data fetching with automatic caching (`staleTime: Infinity`) and refetch-on-demand.

---

## Backend Architecture

### Request Lifecycle

```
HTTP Request
  │
  ├── Auth0 middleware (express-openid-connect)
  │     └── Validates OIDC session for /admin/* routes
  │
  ├── Route matching (server/routes.ts)
  │     ├── /api/products/:serial     → productApi.ts
  │     ├── /api/webhooks/salsify-*   → salsifyParser.ts
  │     ├── /admin/api/*              → admin handlers (role-checked)
  │     └── /api/analytics/track      → analytics event storage
  │
  ├── Storage layer (server/storage.ts)
  │     └── IStorage interface → DbStorage (Drizzle/Neon) or MemStorage (tests)
  │
  └── HTTP Response
```

### Storage Abstraction

`server/storage.ts` defines an `IStorage` interface implemented by:

- **`DbStorage`**: Uses Drizzle ORM against Neon PostgreSQL (production)
- **`MemStorage`**: In-memory Map-based store (development/testing)

This abstraction allows the entire data layer to be swapped without touching route logic.

### Server Entry Point (`server/index.ts`)

1. Initializes `express-openid-connect` with Auth0 OIDC config
2. Mounts all API and admin routes via `registerRoutes()`
3. In **development**: mounts Vite dev server middleware (HMR)
4. In **production**: serves `dist/public/` as static files
5. Starts `node-cron` scheduler for nightly FTP import

---

## Database Design

### Schema Overview (`shared/schema.ts`)

```
serial_mappings
  ├── PK: id (serial)
  ├── serialNumber (text, not null)
  ├── sku (text, not null)
  ├── brand (text, not null)
  ├── dateScanned (text)
  └── UNIQUE(serialNumber, sku, brand, dateScanned)

products
  ├── PK: (sku, brand)   ← composite — supports OEM variants
  ├── name (text)
  ├── attributes (jsonb) ← specifications as key-value pairs
  ├── salsifyId (text)
  └── parentId (text)

product_assets
  ├── id (serial)
  ├── FK: (sku, brand) → products
  ├── lifestyleImageUrl, cropImageUrl, alternativeImageUrls (jsonb)
  └── salsifyAssetId

product_documents
  ├── id (serial)
  ├── FK: (sku, brand) → products
  ├── documentType (text)  ← 'installation_guide', 'spec_sheet', etc.
  ├── documentUrl (text)
  └── salsifySourceUrl

products_localized
  ├── PK: (sku, brand, locale)   ← locale-specific product data
  ├── name (text)
  └── attributes (jsonb)

product_documents_localized
  ├── PK: (id, locale)
  ├── FK: id → product_documents
  ├── documentUrl (text)
  └── locale (text)

api_cache
  ├── PK: (sku, brand, locale)
  ├── data (jsonb)           ← cached API response
  ├── createdAt (timestamp)
  └── expiresAt (timestamp)  ← 24-hour TTL

webhook_logs
  ├── id (serial)
  ├── source, brand, locale
  ├── status (text)          ← received|downloading|parsing|importing|succeeded|failed
  ├── startedAt, completedAt
  ├── duration (integer, ms)
  ├── recordsProcessed, recordsImported
  └── errorMessage

analytics_events
  ├── id (serial)
  ├── eventType (text)       ← product_lookup|document_download|warranty_click
  ├── serialNumber, sku, brand, locale
  ├── documentType, documentName
  ├── userAgent
  └── createdAt (timestamp)
```

### Key Design Decisions

| Decision | Rationale |
|---|---|
| Composite PK `(sku, brand)` on products | Supports white-label/OEM variants of the same physical product |
| Separate `products_localized` table | Clean locale fallback chain without nullable columns per language |
| JSONB `attributes` column | Salsify attributes are schema-less; JSONB avoids wide sparse tables |
| `api_cache` table | 24-hour TTL reduces repeated Drizzle queries for high-traffic products |
| `webhook_logs` deduplication | `downloadUrl + locale` fingerprint prevents duplicate Salsify imports |

---

## Data Flow Diagrams

### 1. Serial Number Lookup

```mermaid
sequenceDiagram
    participant User
    participant React
    participant Express
    participant Cache
    participant DB

    User->>React: Enter serial number
    React->>Express: GET /api/products/:serial?locale=fr-CA
    Express->>Cache: Check api_cache (sku, brand, locale)
    alt Cache HIT (< 24h)
        Cache-->>Express: Cached product JSON
    else Cache MISS
        Express->>DB: SELECT FROM serial_mappings WHERE serialNumber = ?
        DB-->>Express: { sku, brand }
        Express->>DB: SELECT FROM products + products_localized (locale fallback)
        DB-->>Express: Product data
        Express->>DB: SELECT FROM product_assets, product_documents
        DB-->>Express: Assets + documents
        Express->>Cache: INSERT INTO api_cache (TTL 24h)
    end
    Express-->>React: ProductResponse JSON
    React->>React: Render ProductDetail component
    React->>Express: POST /api/analytics/track (product_lookup event)
```

### 2. Salsify Webhook Import

```mermaid
sequenceDiagram
    participant Salsify
    participant Express
    participant DB

    Salsify->>Express: POST /api/webhooks/salsify-import?key=SECRET&locale=en-US
    Express->>Express: Validate SALSIFY_WEBHOOK_KEY
    Express->>DB: INSERT webhook_logs (status: received)
    Express-->>Salsify: 202 Accepted (async processing begins)
    Express->>Express: Parse Salsify payload (salsifyParser.ts)
    Note over Express: Extract products, assets, documents
    Note over Express: Apply locale-specific field mapping
    Express->>DB: UPSERT products (composite key: sku, brand)
    Express->>DB: UPSERT product_assets
    Express->>DB: UPSERT product_documents
    Express->>DB: UPSERT products_localized
    Express->>DB: UPDATE webhook_logs (status: succeeded)
    Express->>DB: DELETE FROM api_cache (invalidate affected products)
```

### 3. Nightly FTP Import

```mermaid
sequenceDiagram
    participant Cron
    participant FTP
    participant Express
    participant DB

    Cron->>Express: Trigger at 11:45 PM EST (scheduler.ts)
    Express->>FTP: Connect to FTP_HOST with credentials
    loop For each file in FTP_FILENAMES
        Express->>FTP: Download CSV file
        FTP-->>Express: CSV data
        Express->>Express: Parse CSV with column alias mapping
        Express->>Express: Handle scientific notation in serial numbers
        Express->>DB: UPSERT serial_mappings (serialNumber, sku, brand)
    end
    Express->>FTP: Disconnect
    Express->>DB: Log import result to webhook_logs
```

### 4. Locale Detection Chain

```mermaid
flowchart TD
    A[Request arrives] --> B{URL ?locale= param?}
    B -- Yes --> Z[Use URL locale]
    B -- No --> C{LocalStorage key set?}
    C -- Yes --> Z
    C -- No --> D{Accept-Language header}
    D -- Matches supported --> Z
    D -- No match --> E{CF-IPCountry / X-Country header}
    E -- CA --> F[en-CA]
    E -- Other --> G[en-US default]
    F --> Z
    G --> Z
    Z --> H{Locale data exists?}
    H -- Yes --> I[Serve localized response]
    H -- No --> J{Fallback chain}
    J --> K[fr-CA → en-CA → en-US]
    K --> I
```

---

## External Integrations

### Cloudinary (Image CDN)

- **Purpose**: Hosts all product images; serves optimized formats automatically
- **Integration Point**: Client-side only (`client/src/lib/cloudinary.ts`)
- **Transformation Applied**:
  ```
  f_auto   → Serves WebP/AVIF based on browser capability
  q_auto   → Adjusts quality based on network conditions
  ```
- **Strategy**: Clean Cloudinary URLs are stored in the database. The `applyCloudinaryAutoFormat()` function injects transformation parameters at render time — not at import time — preserving URL flexibility.

### Salsify PIM (Webhooks)

- **Purpose**: Source of truth for product catalog data (names, specs, images, documents)
- **Integration Point**: `POST /api/webhooks/salsify-import`
- **Auth**: Query parameter `?key=SALSIFY_WEBHOOK_KEY`
- **Payload Formats Supported**:
  1. **Notification URL**: Salsify sends a download URL; server fetches the full export
  2. **Direct Data**: Salsify embeds product JSON directly in the webhook body
- **Processing**: Async (202 response), parsed by `server/services/salsifyParser.ts`
- **Locale Targeting**: `?locale=en-US|en-CA|fr-CA` query param routes data to correct localized table

### Auth0 (Authentication)

- **Purpose**: Secure admin dashboard access
- **Protocol**: OpenID Connect (OIDC) via `express-openid-connect`
- **Role Claim**: `https://medallion.americanbathgroup.com/roles` (custom namespace)
- **Required Role**: `QR Medallion Admin`
- **Flow**: Browser → Auth0 Universal Login → callback → session cookie → admin routes

### BazaarVoice (Reviews)

- **Purpose**: User-generated product reviews and ratings
- **Integration**: Script injection (no server-side involvement)
- **Scope**: Maax brand products only
- **Locale Handling**: Loads `en_US` or `fr_CA` locale-specific BazaarVoice script

---

## Multi-Locale Strategy

### Supported Locales

| Code | Language |
|---|---|
| `en-US` | English (United States) |
| `en-CA` | English (Canada) |
| `fr-CA` | French (Canada) |

### Locale Fallback Chain (Server)

When locale-specific data is not available, the server walks this chain:

```
Requested: fr-CA → Try en-CA → Try en-US → Error 404
```

### Storage Architecture

| Table | Purpose |
|---|---|
| `products` | Canonical product record (sku + brand) |
| `products_localized` | Locale-specific name/attributes overrides |
| `product_documents` | Canonical document URLs |
| `product_documents_localized` | Locale-specific document URL variants |

### Client-Side Locale Management

1. `LocaleProvider` wraps the app, exposing `useLocale()` hook
2. Locale is detected on first load (see detection chain above)
3. Selection is persisted to `localStorage`
4. Geo-detection sets a separate `GEO_DETECTED_KEY` flag to avoid re-prompting
5. `LocaleSelector` component allows explicit override

---

## Authentication & Authorization

### Admin Access Flow

```
Browser → /admin
  → express-openid-connect redirects to Auth0
  → User authenticates (social or username/password)
  → Auth0 Post-Login Action attaches roles to ID token
  → Redirect back to /admin/callback
  → Server validates token, creates encrypted session cookie
  → Role "QR Medallion Admin" checked on every /admin/api/* request
  → 403 if role absent
```

### Middleware Structure

```typescript
// Pseudo-code — see server/index.ts and server/routes.ts

app.use(auth(auth0Config));          // OIDC session management

function requireAdmin(req, res, next) {
  if (!req.oidc.isAuthenticated()) return res.status(401).json(...);
  const roles = req.oidc.user['https://medallion.americanbathgroup.com/roles'] ?? [];
  if (!roles.includes('QR Medallion Admin')) return res.status(403).json(...);
  next();
}

app.use('/admin/api', requireAdmin); // Protects all admin API endpoints
```

---

## Caching Strategy

| Layer | Mechanism | TTL |
|---|---|---|
| Server DB | `api_cache` table (PostgreSQL) | 24 hours |
| Client | TanStack Query in-memory cache | `staleTime: Infinity` (session lifetime) |
| Image CDN | Cloudinary edge cache | CDN-controlled |

**Cache Invalidation**: When a Salsify webhook or FTP import updates a product, the corresponding `api_cache` rows for that `(sku, brand)` are deleted, forcing fresh queries on next request.

**Manual Invalidation Endpoint**: `DELETE /admin/api/cache/:sku/:brand` is available to admins for on-demand cache busting.

---

## State Management

### Server State (TanStack Query)

All data fetched from the API is managed by TanStack Query:

```typescript
// Example: product lookup
const { data, isLoading, error } = useQuery({
  queryKey: ['product', serialNumber, locale],
  queryFn: () => fetch(`/api/products/${serialNumber}?locale=${locale}`).then(r => r.json()),
  staleTime: Infinity,   // Don't refetch unless manually invalidated
});
```

### Client State (React Context + Hooks)

| Context/Hook | Manages |
|---|---|
| `LocaleProvider` / `useLocale()` | Current locale, detection state |
| `useToast()` | Toast notification queue |
| Component-local `useState` | Form values, modal open/close, tab selection |

### Persistent State (localStorage)

| Key | Value |
|---|---|
| `LOCALE_STORAGE_KEY` | User's selected locale string |
| `GEO_DETECTED_KEY` | Boolean flag (geo-detection already ran) |
