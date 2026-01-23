# Serial Number Lookup Application

## Overview
This web application facilitates product information retrieval via serial number lookup. It provides users with access to product details, including images, specifications, and documentation, through a modern React UI. The backend, built with Node.js/Express and PostgreSQL, supports efficient data storage and retrieval, alongside robust administrative features for data management and import. The project aims to streamline product support and information dissemination.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend is built with React 18+ and TypeScript, utilizing Vite for development and bundling. It employs `shadcn/ui` (New York style) with Tailwind CSS for a consistent and modern UI, supporting theming via CSS variables. State management is handled by TanStack Query for server state and React hooks for local component state. Wouter is used for client-side routing.

### Backend Architecture
The backend is an Express.js server developed with TypeScript, providing RESTful APIs for product lookup and administrative tasks. It uses Drizzle ORM for type-safe database interactions and supports both in-memory and PostgreSQL storage. Key features include structured error handling, custom middleware, and integration with Vite for development.

### Database Schema
The database schema is designed around a composite primary key architecture (SKU, Brand) to support OEM/white-label products. Core tables include `Serial Mappings` (for serial to SKU/brand translation), `Products`, `Product Assets`, `Product Documents`, and localized versions (`Products Localized`, `Product Documents Localized`) for multi-language support. An `API Cache` table provides performance optimization with TTL-based invalidation, and `Webhook Logs` offer an audit trail for data imports.

### Technical Implementations
- **Composite Primary Key Architecture**: Uses (sku, brand) for product identification, allowing unique product data per brand for the same SKU.
- **Serial Number History**: Tracks reassignment of serial numbers over time, with lookups returning the most recent assignment.
- **Multi-Language Localization**: Supports en-US, en-CA, fr-CA with a translation child-table strategy and locale fallback. Frontend and API support locale-specific data retrieval.
- **Geo-Location Based Locale Detection**: Automatic locale detection via `/api/locale/detect` endpoint with the following priority order:
  1. **Device/Browser Preferences (Accept-Language header)**: Takes priority to respect user's explicit language choice. French browser settings → fr-CA, en-CA settings → en-CA.
  2. **Country Geolocation (Cloudflare CF-IPCountry or X-Country headers)**: Falls back to country-based detection. Canada → en-CA, France → fr-CA, US → en-US.
  3. **Default**: Falls back to en-US if no detection signals available.
  - This design ensures Quebec users with French browser settings automatically receive fr-CA content, while English-speaking Canadians get en-CA.
  - First-visit detection: When no stored locale preference exists, the app fetches geo-detected locale from the server.
  - Auto-switch for unavailable locales: If a product lacks data for the user's current locale, automatically switches to the first available locale.
- **Data Import Strategy**: Supports FTP CSV imports and Salsify webhooks. Salsify integration handles two payload formats, filters by product inheritance level, and extracts brand information dynamically. Webhook status is tracked via `Webhook Logs`.
- **Cloudinary Image Optimization**: Applies `f_auto` transformation to Cloudinary image URLs on the frontend during rendering. This enables automatic format selection (WebP, AVIF, JPEG) based on browser capabilities, reducing image file sizes by ~30% for faster page loads. URLs stored in the database remain clean for flexibility, while the frontend applies the optimization when images are displayed.
- **Deterministic ID Generation**: Ensures import idempotency for products, assets, and documents, preventing duplicates.
- **Caching Strategy**: Product data is cached in the database with a 24-hour TTL, reducing external API calls.
- **Document Download System**: Uses Cloudinary with `fl_attachment` for direct, branded document downloads, preserving original filenames.
- **Field Formatting System**: Automates cleanup and intelligent formatting (e.g., inch-to-fraction conversion) for product specification fields.
- **Admin Authentication**: Auth0 integration for `/admin` route protection, including role-based access control requiring the "QR Medallion Admin" role.
- **BazaarVoice Reviews Integration**: Product reviews and ratings for Maax brand products only. Uses the modern bv.js data attribute approach with locale-aware script loading (en-US/en-CA → en_US, fr-CA → fr_CA). Components include BazaarVoiceLoader (script management), BazaarVoiceRatingSummary, and BazaarVoiceReviews. Cross-origin script errors are suppressed via an inline handler in index.html to prevent Vite's error overlay from triggering. Dynamic language switching is supported: when locale changes, the loader clears BazaarVoice global state (window.BV, window.bvCallback, window.$BV), removes existing container content, and reloads the script with the new locale. Container components use locale-based keys to force remounting.

## External Dependencies

### Database
- **Neon Serverless PostgreSQL**: For production database hosting, utilizing WebSocket-based connections and connection pooling.

### Third-Party Services
- **FTP server integration**: Via `basic-ftp` package for CSV import functionality.
- **Cloudinary CDN**: For hosting product images and managing document downloads.
- **Auth0**: For administrative user authentication and role-based access control.
- **BazaarVoice**: For product reviews and ratings (Maax brand only). Uses bv.js script from `apps.bazaarvoice.com/deployments/americanbathgroup/maax/production/{locale}/bv.js`.

### UI Component Dependencies
- **Radix UI**: Provides accessible, unstyled component primitives.
- **Lucide React**: Icon library.
- **class-variance-authority (CVA)**: For managing component variants.
- **CMDK**: For command palette functionality.

### Development Tools
- **ESBuild**: For production server bundling.
- **tsx**: For TypeScript execution in development.

## API Endpoints

### Public Endpoints (No Authentication Required)

#### Product Lookup
- **GET** `/api/products/:serialNumber` - Lookup product by serial number
  - Query parameters: `locale` (optional, defaults to en-US)
  - Returns: Product details including name, brand, attributes, images, and documents
  - Example: `/api/products/ABC123?locale=fr-CA`

#### Serial Mappings
- **POST** `/api/serial-mappings` - Create a serial number to product mapping
  - Body: `{ serialNumber, sku, brand, dateScanned }`
  - Returns: Success/error status

#### Locale Detection
- **GET** `/api/locale/detect` - Auto-detect user's preferred locale
  - Returns: `{ locale, source, ... }` based on device language or geolocation
  - Sources: `accept-language`, `cloudflare`, `x-country`, `default`

#### File Download
- **GET** `/api/download` - Download documents with proper filename handling
  - Query parameters: `url` (required), `filename` (optional)
  - Used for branded document downloads from Cloudinary

#### Webhooks
- **POST** `/api/webhooks/salsify-import` - Receive Salsify product data exports
  - Authentication: Query parameter `brand` required
  - Body: Salsify JSON payload (supports both array and object formats)
  - Handles: Products, images, documents, multi-language localization

#### Cache Management
- **POST** `/api/cache/clear-expired` - Clear expired cache entries (TTL-based)
  - Returns: Success/error status

### Admin Endpoints (Requires Auth0 "QR Medallion Admin" Role)

#### Brand Management
- **GET** `/admin/api/brands` - Get list of available brands
  - Returns: `{ brands: [...] }`

#### Manual Serial Mapping
- **POST** `/admin/api/serial-mapping` - Manually create a serial mapping
  - Body: `{ brand, sku, serialNumber, dateScanned }`
  - Returns: Success status and mapping details

#### CSV Import
- **POST** `/admin/api/import-serial-mappings` - Upload CSV file with serial mappings
  - Body: `{ csvContent: "serial_number,sku,brand\n..." }`
  - Required columns: serial_number, sku, brand
  - Optional columns: date_scanned
  - Returns: Import results with count and any errors

#### FTP Import
- **POST** `/admin/api/import-from-ftp` - Import serial mappings from FTP server
  - Uses environment secrets: FTP_HOST, FTP_USER, FTP_PASSWORD, FTP_PATH, FTP_FILENAMES
  - Returns: Import results with count and any errors

#### Webhook Logs
- **GET** `/admin/api/webhook-logs` - View webhook import history
  - Query parameters: `limit` (optional, default 50, max 100)
  - Returns: Array of webhook logs with status, timing, and error details

#### Analytics
- **GET** `/admin/api/analytics` - View usage analytics summary
  - Query parameters: `days` (optional, default 30, max 365)
  - Returns: `{ totalLookups, totalDownloads, totalWarrantyClicks, lookupsByBrand, downloadsByType, dailyStats, period }`

#### Analytics Tracking (Public)
- **POST** `/api/analytics/track` - Track analytics events
  - Body: `{ eventType: 'product_lookup' | 'document_download' | 'warranty_click', serialNumber?, sku?, brand?, locale?, documentType?, documentName? }`
  - Returns: `{ success: true }`
  - Note: Public endpoint, automatically captures user agent

### Frontend Routes (Client-Side)

- **GET** `/` - Home page / Serial number lookup page
- **GET** `/product/:serialNumber` - Product detail page (redirects from QR code URL)
- **GET** `/admin` - Admin panel (protected by Auth0 login)