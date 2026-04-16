# Components and Modules

A directory-by-directory map of the codebase covering all major components, hooks, utilities, services, and data models.

---

## Table of Contents

- [Directory Overview](#directory-overview)
- [Shared: `shared/`](#shared-schema)
- [Server: `server/`](#server)
  - [Entry & Config](#entry--config)
  - [Routes](#routes-serverroutests)
  - [Services](#services)
  - [Brand & Field Configuration](#brand--field-configuration)
- [Client: `client/src/`](#client-srcc)
  - [Pages](#pages)
  - [Components](#components)
  - [Hooks](#hooks)
  - [Lib (Utilities)](#lib-utilities)

---

## Directory Overview

```
QR-Medallion-V2/
├── shared/schema.ts              ← Single source of truth: DB schema + Zod types
├── server/
│   ├── index.ts                  ← Server bootstrap
│   ├── routes.ts                 ← All REST endpoints
│   ├── db.ts                     ← Drizzle + Neon connection
│   ├── storage.ts                ← IStorage interface + implementations
│   ├── vite.ts                   ← Vite dev middleware
│   ├── services/
│   │   ├── productApi.ts         ← Product lookup & assembly logic
│   │   ├── salsifyParser.ts      ← Salsify webhook parsing
│   │   ├── ftpImport.ts          ← FTP CSV import logic
│   │   └── scheduler.ts          ← Cron job definitions
│   └── config/
│       ├── brands.ts             ← Brand configuration registry
│       └── fieldMapping.ts       ← Salsify field → UI section mapping
└── client/src/
    ├── App.tsx                   ← Router + providers
    ├── main.tsx                  ← React DOM entry point
    ├── index.css                 ← Global Tailwind styles
    ├── pages/
    │   ├── product.tsx           ← /:serialNumber page
    │   ├── admin.tsx             ← /admin dashboard
    │   └── not-found.tsx
    ├── components/
    │   ├── ProductDetail.tsx      ← Core product display
    │   ├── SerialLookup.tsx       ← Home page input form
    │   ├── ImageGallery.tsx       ← Product image carousel
    │   ├── SpecificationsTable.tsx
    │   ├── FeaturesList.tsx
    │   ├── DownloadSection.tsx
    │   ├── ErrorState.tsx
    │   ├── LoadingSkeleton.tsx
    │   ├── LocaleSelector.tsx
    │   ├── BazaarVoice.tsx
    │   └── ui/                   ← shadcn/ui primitives (~50 files)
    ├── hooks/
    │   ├── use-locale.tsx
    │   ├── use-toast.ts
    │   └── use-mobile.tsx
    └── lib/
        ├── cloudinary.ts
        ├── analytics.ts
        ├── translations.ts
        ├── formatters.ts
        ├── queryClient.ts
        └── utils.ts
```

---

## Shared Schema

### `shared/schema.ts`

The single source of truth for the entire data model. Consumed by both the server (Drizzle ORM) and client (Zod validators and TypeScript types).

#### Drizzle Table Definitions

```typescript
// Serial number to product mapping
export const serialMappings = pgTable('serial_mappings', {
  id: serial('id').primaryKey(),
  serialNumber: text('serial_number').notNull(),
  sku: text('sku').notNull(),
  brand: text('brand').notNull(),
  dateScanned: text('date_scanned'),
}, (t) => [uniqueIndex().on(t.serialNumber, t.sku, t.brand, t.dateScanned)]);

// Core product (composite PK supports OEM/white-label variants)
export const products = pgTable('products', {
  sku: text('sku').notNull(),
  brand: text('brand').notNull(),
  name: text('name'),
  attributes: jsonb('attributes'),
  salsifyId: text('salsify_id'),
  parentId: text('parent_id'),
}, (t) => [primaryKey({ columns: [t.sku, t.brand] })]);

// Locale-specific product overrides
export const productsLocalized = pgTable('products_localized', {
  sku: text('sku').notNull(),
  brand: text('brand').notNull(),
  locale: text('locale').notNull(),
  name: text('name'),
  attributes: jsonb('attributes'),
}, (t) => [primaryKey({ columns: [t.sku, t.brand, t.locale] })]);

// Product images
export const productAssets = pgTable('product_assets', {
  id: serial('id').primaryKey(),
  sku: text('sku').notNull(),
  brand: text('brand').notNull(),
  lifestyleImageUrl: text('lifestyle_image_url'),
  cropImageUrl: text('crop_image_url'),
  alternativeImageUrls: jsonb('alternative_image_urls'),
  salsifyAssetId: text('salsify_asset_id'),
});

// Product documents (guides, spec sheets, warranty)
export const productDocuments = pgTable('product_documents', {
  id: serial('id').primaryKey(),
  sku: text('sku').notNull(),
  brand: text('brand').notNull(),
  documentType: text('document_type'),
  documentUrl: text('document_url'),
  documentName: text('document_name'),
  salsifySourceUrl: text('salsify_source_url'),
});

// 24-hour cache for assembled product API responses
export const apiCache = pgTable('api_cache', {
  sku: text('sku').notNull(),
  brand: text('brand').notNull(),
  locale: text('locale').notNull(),
  data: jsonb('data').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  expiresAt: timestamp('expires_at').notNull(),
}, (t) => [primaryKey({ columns: [t.sku, t.brand, t.locale] })]);

// Analytics events
export const analyticsEvents = pgTable('analytics_events', {
  id: serial('id').primaryKey(),
  eventType: text('event_type').notNull(),
  serialNumber: text('serial_number'),
  sku: text('sku'),
  brand: text('brand'),
  locale: text('locale'),
  documentType: text('document_type'),
  documentName: text('document_name'),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at').defaultNow(),
});
```

#### Zod Validation Schemas

Exported alongside each table for use in API input validation:

| Zod Schema | Validates |
|---|---|
| `insertSerialMappingSchema` | POST body for manual serial mapping creation |
| `insertProductSchema` | Product upsert payload |
| `insertProductAssetSchema` | Asset upsert payload |
| `insertProductDocumentSchema` | Document upsert payload |
| `insertAnalyticsEventSchema` | Analytics event POST body |

#### Constants

```typescript
export const SUPPORTED_LOCALES = ['en-US', 'en-CA', 'fr-CA'] as const;
export type SupportedLocale = typeof SUPPORTED_LOCALES[number];
```

---

## Server

### Entry & Config

#### `server/index.ts`

Bootstraps the entire application:

1. Configures `express-openid-connect` with Auth0 credentials
2. Calls `registerRoutes(app)` to mount all API routes
3. In development: attaches Vite middleware for HMR
4. In production: serves `dist/public/` as static files and falls back to `index.html` for all non-API routes (SPA support)
5. Starts the node-cron scheduler

#### `server/db.ts`

```typescript
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';

const sql = neon(process.env.DATABASE_URL!);
export const db = drizzle(sql, { schema });
```

Exports the `db` instance used throughout the server layer.

#### `server/storage.ts`

Defines the `IStorage` interface — every data access operation the application needs. Two implementations:

| Class | Usage |
|---|---|
| `DbStorage` | Production — delegates to Drizzle ORM + Neon |
| `MemStorage` | Development/testing — in-memory Maps |

Key `IStorage` methods:

| Method | Description |
|---|---|
| `getProductBySerial(serial, locale)` | Full product lookup with locale fallback |
| `upsertProduct(data)` | Insert or update product record |
| `upsertProductLocalized(data)` | Insert or update locale-specific product |
| `upsertProductAsset(data)` | Insert or update image asset |
| `upsertProductDocument(data)` | Insert or update document record |
| `createSerialMapping(data)` | Create serial → SKU/brand mapping |
| `bulkCreateSerialMappings(data[])` | Batch insert serial mappings |
| `getCachedResponse(sku, brand, locale)` | Read from api_cache if not expired |
| `setCachedResponse(sku, brand, locale, data)` | Write to api_cache with 24h expiry |
| `invalidateCache(sku, brand)` | Delete all cache rows for a product |
| `createWebhookLog(data)` | Write import audit log |
| `updateWebhookLog(id, data)` | Update import status/progress |
| `trackAnalyticsEvent(data)` | Append analytics event row |

---

### Routes (`server/routes.ts`)

All REST endpoints are registered in a single `registerRoutes(app)` function.

#### Public Endpoints

| Method | Path | Handler | Description |
|---|---|---|---|
| `GET` | `/api/products/:serialNumber` | `productApi.lookupProduct()` | Resolve serial to product with locale-specific data |
| `GET` | `/api/locale/detect` | inline | Detect user locale from headers |
| `GET` | `/api/download` | inline | Proxy Cloudinary download with branded filename |
| `POST` | `/api/analytics/track` | inline | Record an analytics event |
| `POST` | `/api/webhooks/salsify-import` | `salsifyParser.handleWebhook()` | Receive Salsify PIM data (async) |

**`GET /api/products/:serialNumber`** query parameters:

| Param | Type | Default | Description |
|---|---|---|---|
| `locale` | `en-US \| en-CA \| fr-CA` | `en-US` | Requested content locale |

**`GET /api/download`** query parameters:

| Param | Type | Required | Description |
|---|---|---|---|
| `url` | string | Yes | Cloudinary document URL |
| `filename` | string | No | Override download filename |

**`POST /api/analytics/track`** body:

```json
{
  "eventType": "product_lookup | document_download | warranty_click",
  "serialNumber": "string",
  "sku": "string",
  "brand": "string",
  "locale": "string",
  "documentType": "string",
  "documentName": "string"
}
```

#### Admin Endpoints (require `QR Medallion Admin` role)

| Method | Path | Description |
|---|---|---|
| `GET` | `/admin/api/brands` | List all configured brands |
| `POST` | `/admin/api/serial-mapping` | Create a single serial mapping |
| `POST` | `/admin/api/import-serial-mappings` | Bulk import from CSV text body |
| `POST` | `/admin/api/import-from-ftp` | Trigger FTP import manually |
| `GET` | `/admin/api/webhook-logs` | Paginated import history |
| `GET` | `/admin/api/analytics` | Analytics summary with breakdowns |
| `DELETE` | `/admin/api/cache/:sku/:brand` | Manually invalidate product cache |

---

### Services

#### `server/services/productApi.ts`

Core product resolution logic:

1. Query `serial_mappings` table for `{ sku, brand }` by serial number
2. Check `api_cache`; return cached response if valid (< 24h)
3. Fetch from `products` + `products_localized` with fallback chain
4. Join `product_assets` and `product_documents` (with localized variants)
5. Assemble and return a unified `ProductResponse` object
6. Write assembled response to `api_cache`

Also contains `validateCloudinaryUrl()` — strips invalid transformation parameters from stored URLs before applying auto-format.

#### `server/services/salsifyParser.ts`

Parses Salsify PIM webhook payloads into normalized database records.

**Responsibilities**:
- Detect payload format (notification URL vs. direct data)
- Fetch full export from Salsify download URL if needed
- Walk product hierarchy (parent → child variants)
- Map Salsify attribute keys to internal field names using `fieldMapping.ts`
- Extract images (lifestyle, crop, alternatives) from Salsify digital assets
- Extract documents by type (installation guide, spec sheet, warranty, etc.)
- Upsert all records in the correct localized table based on `?locale=` param
- Log all stages to `webhook_logs` table

**Field Mapping**: Salsify attribute names are inconsistent across product categories. `fieldMapping.ts` defines a lookup from raw Salsify keys (e.g., `"Rough-In Size (In.)"`) to normalized internal keys and UI sections.

#### `server/services/ftpImport.ts`

Handles CSV import from a remote FTP server.

**Column Alias Mapping**: Different ERP systems export CSVs with different header names. The service maintains an alias table:

| Canonical Column | Accepted Aliases |
|---|---|
| `serial_number` | `serial`, `serialnumber`, `Serial Number`, `SERIAL` |
| `sku` | `SKU`, `model`, `model_number`, `part_number` |
| `brand` | `Brand`, `BRAND`, `manufacturer` |
| `date_scanned` | `date`, `scan_date`, `Date Scanned` |

**Scientific Notation Handling**: Some ERP systems export long serial numbers in scientific notation (e.g., `1.23456E+11`). The service detects and converts these to full integer strings before inserting.

#### `server/services/scheduler.ts`

Defines cron jobs that run in the server process:

| Job | Schedule | Action |
|---|---|---|
| FTP Import | `45 23 * * *` (11:45 PM EST) | Download configured FTP CSV files and upsert serial mappings |

---

### Brand & Field Configuration

#### `server/config/brands.ts`

Registry of all supported brands. Each brand entry contains:

```typescript
interface BrandConfig {
  key: string;           // e.g., 'american_standard'
  displayName: string;
  primaryColor: string;  // Hex color for UI theming
  logoUrl: string;
  warrantyUrl: string;
  maintenanceUrl: string;
  contactPhone: string;
  contactUrl: string;
}
```

Used by the frontend to render brand-appropriate colors, logos, and support links in `ProductDetail`.

#### `server/config/fieldMapping.ts`

Maps raw Salsify attribute keys to:
1. Normalized internal field names (snake_case)
2. UI section assignment (`specifications`, `features`, `dimensions`, etc.)
3. Display label overrides

---

## Client (`client/src/`)

### Pages

#### `client/src/pages/product.tsx`

Route: `/:serialNumber`

Responsibilities:
- Reads `serialNumber` from the URL path (Wouter)
- Reads `locale` query parameter or falls back to `useLocale()` hook value
- Fires `GET /api/products/:serialNumber?locale=` via TanStack Query
- Renders `<LoadingSkeleton>` during fetch
- Renders `<ErrorState>` on 404 or network failure
- Renders `<ProductDetail>` on success
- Tracks `product_lookup` analytics event on successful load

#### `client/src/pages/admin.tsx`

Route: `/admin`

A multi-tab admin dashboard. Tabs:

| Tab | Description |
|---|---|
| Manual Entry | Form to create a single serial mapping |
| CSV Import | Paste raw CSV text for bulk serial mapping import |
| File Upload | Upload a CSV file from disk |
| FTP Import | Button to trigger on-demand FTP import |
| Webhook Logs | Paginated table of import history with status badges |
| Analytics | Summary cards + by-brand and by-event-type tables |

Auth guard: renders a login prompt if the user is not authenticated with the `QR Medallion Admin` role.

---

### Components

#### `ProductDetail.tsx`

**Props**:

| Prop | Type | Description |
|---|---|---|
| `product` | `ProductResponse` | Full assembled product object from API |
| `serialNumber` | `string` | Serial number used for the lookup |

**Renders**:
- Brand logo and name (from `brands.ts` config via `product.brand`)
- Product name and SKU
- `<ImageGallery>` with all product images
- `<SpecificationsTable>` with attributes grouped by section
- `<FeaturesList>` for bullet-point feature highlights
- `<DownloadSection>` for installation guides and spec sheets
- After-sale service card with warranty/maintenance/contact links
- `<BazaarVoice>` review widget (Maax brand only)
- `<LocaleSelector>` in the header

#### `SerialLookup.tsx`

**Props**: None (self-contained)

Home page form. Accepts a serial number input, validates it client-side, and navigates to `/:serialNumber` on submit.

#### `ImageGallery.tsx`

**Props**:

| Prop | Type | Description |
|---|---|---|
| `lifestyleImageUrl` | `string \| null` | Primary lifestyle image |
| `cropImageUrl` | `string \| null` | Cropped/detail image |
| `alternativeImageUrls` | `string[]` | Additional images |

Renders a carousel/gallery. Applies `applyCloudinaryAutoFormat()` to all image URLs before rendering `<img>` tags. Handles missing images gracefully with a placeholder.

#### `SpecificationsTable.tsx`

**Props**:

| Prop | Type | Description |
|---|---|---|
| `attributes` | `Record<string, unknown>` | Flat key-value specification map |
| `section` | `string` | Section filter (renders only matching attributes) |

Applies `formatInches()` to values that represent inch measurements, and `formatFieldLabel()` to strip unit suffixes from keys.

#### `FeaturesList.tsx`

**Props**:

| Prop | Type | Description |
|---|---|---|
| `features` | `string[]` | Array of feature bullet strings |

Simple ordered/unordered list with brand-colored bullet styling.

#### `DownloadSection.tsx`

**Props**:

| Prop | Type | Description |
|---|---|---|
| `documents` | `ProductDocument[]` | Array of document objects |
| `locale` | `SupportedLocale` | Current locale for document selection |

Groups documents by type. Each download link routes through `/api/download?url=...` to set the correct `Content-Disposition` filename header. Fires `document_download` analytics event on click.

#### `LocaleSelector.tsx`

**Props**: None (reads/writes via `useLocale()` hook)

Dropdown or button group rendering the three supported locales. Sets locale in context and persists to `localStorage`.

#### `BazaarVoice.tsx`

**Props**:

| Prop | Type | Description |
|---|---|---|
| `sku` | `string` | Product SKU for BazaarVoice product ID |
| `locale` | `SupportedLocale` | Determines which BV script locale to load |

Dynamically injects the BazaarVoice JavaScript snippet and renders the review container `<div>` elements with the appropriate data attributes.

#### `ErrorState.tsx`

**Props**:

| Prop | Type | Description |
|---|---|---|
| `serialNumber` | `string` | The serial that produced no results |
| `error` | `Error \| null` | Error object for message display |

Renders a branded error card with a "Try again" action that clears the query and returns to the home page.

#### `LoadingSkeleton.tsx`

**Props**: None

Animated placeholder skeleton that mirrors the layout of `ProductDetail` — prevents layout shift during initial load.

---

### Hooks

#### `client/src/hooks/use-locale.tsx`

Provides the `LocaleProvider` component and `useLocale()` hook.

```typescript
interface LocaleContextValue {
  locale: SupportedLocale;
  setLocale: (locale: SupportedLocale) => void;
  isGeoDetected: boolean;
}
```

**Detection Priority** (runs once on mount):
1. URL `?locale=` query parameter
2. `localStorage` stored preference
3. `navigator.language` (browser language setting)
4. Server-side geo-detection via `GET /api/locale/detect`
5. Default: `en-US`

#### `client/src/hooks/use-toast.ts`

Standard shadcn/ui toast hook. Provides `toast()` function and manages a queue of active notifications. Consumed by `<Toaster>` in `App.tsx`.

#### `client/src/hooks/use-mobile.tsx`

```typescript
const isMobile = useMobile(); // boolean
```

Returns `true` when `window.innerWidth < 768px`. Uses a `ResizeObserver` to reactively update.

---

### Lib (Utilities)

#### `client/src/lib/cloudinary.ts`

```typescript
// Add f_auto,q_auto transformations to a Cloudinary URL
function applyCloudinaryAutoFormat(url: string): string

// Inject additional Cloudinary transformation parameters
function optimizeCloudinaryUrl(url: string, transforms: string): string
```

**Strategy**: Inserts transformation parameters into the Cloudinary URL path immediately before the version segment. If the URL is not a valid Cloudinary URL, it is returned unchanged.

**Example**:
```
Input:  https://res.cloudinary.com/demo/image/upload/v1234/product.jpg
Output: https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1234/product.jpg
```

#### `client/src/lib/analytics.ts`

```typescript
function trackProductLookup(params: {
  serialNumber: string;
  sku: string;
  brand: string;
  locale: string;
}): Promise<void>

function trackDocumentDownload(params: {
  serialNumber: string;
  sku: string;
  brand: string;
  locale: string;
  documentType: string;
  documentName: string;
}): Promise<void>

function trackWarrantyClick(params: {
  serialNumber: string;
  sku: string;
  brand: string;
  locale: string;
}): Promise<void>
```

All functions POST to `/api/analytics/track`. Fire-and-forget (errors are silently swallowed to avoid blocking UX).

#### `client/src/lib/translations.ts`

Provides UI string translations for all three locales. Used by components for static labels (not product data — that comes from the API).

```typescript
const translations: Record<SupportedLocale, TranslationMap> = {
  'en-US': { ... },
  'en-CA': { ... },
  'fr-CA': { ... },
};

function t(locale: SupportedLocale, key: keyof TranslationMap): string
```

#### `client/src/lib/formatters.ts`

```typescript
// Convert decimal inches to fractional string
// e.g., 45.25 → "45 1/4"
function formatInches(value: number): string

// Remove unit suffixes from specification label keys
// e.g., "Weight (lbs)" → "Weight"
function formatFieldLabel(label: string): string

// Convert document type from plural to singular display name
// e.g., "installation_guides" → "Installation Guide"
function formatDocumentType(type: string): string
```

#### `client/src/lib/queryClient.ts`

Configures the global TanStack Query `QueryClient`:

```typescript
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,      // Never auto-refetch
      retry: 1,                 // One retry on failure
      refetchOnWindowFocus: false,
    },
  },
});
```

#### `client/src/lib/utils.ts`

Re-exports `cn()` from `clsx` + `tailwind-merge` — the standard utility for conditional Tailwind class merging used throughout shadcn/ui components:

```typescript
function cn(...inputs: ClassValue[]): string
```

---

### UI Components (`client/src/components/ui/`)

Approximately 50 pre-built shadcn/ui components based on Radix UI primitives, styled with TailwindCSS. These are not customized — they follow the shadcn/ui patterns exactly and should be updated via the shadcn CLI, not manually edited.

Key primitives used by this application:

| Component | Used In |
|---|---|
| `Button` | All CTAs, form submits |
| `Card` | Product sections, admin panels |
| `Dialog` | Modals |
| `Select` | Locale selector, brand filter |
| `Tabs` | Admin dashboard tab navigation |
| `Table` | Specifications, analytics, webhook logs |
| `Badge` | Import status indicators |
| `Skeleton` | Loading placeholders |
| `Toaster` | Global toast notifications |
| `Accordion` | Collapsible specification sections |
