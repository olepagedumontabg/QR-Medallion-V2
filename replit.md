# Serial Number Lookup Application

## Overview

This is a web application that allows users to look up product information by entering a serial number. The application fetches product details including images, specifications, installation guides, and other documentation. It features a clean, modern interface built with React and shadcn/ui components, backed by a Node.js/Express server with PostgreSQL database storage.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework & Build System**
- React 18+ with TypeScript for type safety and modern component patterns
- Vite as the build tool and development server for fast hot module replacement
- Client-side routing using Wouter (lightweight alternative to React Router)

**UI Component Library**
- shadcn/ui component system (New York style variant) providing accessible, customizable components built on Radix UI primitives
- Tailwind CSS for utility-first styling with custom design tokens
- Custom color system using CSS variables for theming support (light/dark modes)

**State Management**
- TanStack Query (React Query) for server state management, caching, and data fetching
- Local component state with React hooks for UI-specific state

**Design System**
- Typography: Inter font family with defined hierarchy (headings, body, labels)
- Spacing: Tailwind spacing primitives (2, 4, 6, 8, 12, 16, 24)
- Component patterns inspired by Linear's clean design approach
- Mobile-responsive layouts with breakpoint-based grid systems

### Backend Architecture

**Server Framework**
- Express.js server with TypeScript for API endpoints
- Custom middleware for request logging and JSON body parsing
- Development mode integration with Vite's middleware for seamless HMR

**API Design**
- RESTful endpoints for product lookup (`/api/products/:serialNumber`)
- Admin endpoints for serial mapping management and FTP import
- Structured error handling with appropriate HTTP status codes

**Data Layer**
- Drizzle ORM for type-safe database queries and schema management
- Dual storage implementation (in-memory and PostgreSQL) via IStorage interface
- Database connection pooling using Neon's serverless PostgreSQL driver with WebSocket support

### Database Schema

**Composite Primary Key Architecture**
- Products table uses composite primary key (sku, brand) to support OEM/white-label scenarios
- Same SKU can exist under multiple brands with different product data, images, and specifications
- All queries and storage operations filter by both SKU AND brand for data isolation

**Serial Mappings Table**
- Stores mapping between serial numbers, SKUs, and brands
- Fields: `serial_number` (primary key), `sku`, `brand`, `date_scanned`, `created_at`
- Used for initial product lookup to retrieve both SKU and brand
- Supports serial number history: same serial can be reassigned to different SKU/brand combinations over time

**Products Table**
- Composite primary key: (sku, brand)
- Fields: `sku`, `brand`, `salsify_id`, `parent_id`, `product_name`, `attributes` (JSONB), `created_at`, `updated_at`
- Allows same SKU to exist under different brands with unique product data

**Product Assets Table**
- Links product images to specific (sku, brand) combinations
- Fields: `id`, `sku`, `brand`, `asset_type`, `url`, `alt_text`, `sort_order`
- Queries always filter by both sku AND brand

**Product Documents Table**
- Links product documents to specific (sku, brand) combinations
- Fields: `id`, `sku`, `brand`, `document_type`, `url`, `title`
- Queries always filter by both sku AND brand

**API Cache Table**
- Composite primary key: (sku, brand, locale)
- Fields: `sku`, `brand`, `locale`, `product_data` (JSONB), `cached_at`, `expires_at`
- Time-to-live (TTL) based expiration for automatic cache invalidation
- Cache is brand-scoped AND locale-scoped to prevent cross-brand and cross-locale data leakage

**Products Localized Table**
- Composite primary key: (sku, brand, locale)
- Fields: `sku`, `brand`, `locale`, `product_name`, `attributes` (JSONB), `updated_at`
- Stores translated product names and attributes for each supported locale
- Child table to products - references master product by (sku, brand)

**Product Documents Localized Table**
- Primary key: `id`
- Fields: `id`, `sku`, `brand`, `locale`, `document_type`, `document_name`, `url`, `source_url`, `salsify_id`, `created_at`
- Stores translated document names and locale-specific document URLs
- Child table to product_documents - allows same document type to have different translations per locale

**Webhook Logs Table**
- Primary key: `id` (serial)
- Fields: `id`, `received_at`, `status`, `locale`, `brand`, `download_url`, `payload_type`, `source_ip`, `products_count`, `localized_products_count`, `assets_count`, `documents_count`, `error_message`, `duration_ms`, `updated_at`
- Tracks all Salsify webhook import attempts with status progression
- Status values: received, downloading, parsing, importing, succeeded, failed
- Provides production-accessible audit trail for debugging import issues

**Schema Management**
- Drizzle Kit for migrations and schema synchronization
- Zod integration for runtime validation of database operations

### External Dependencies

**Database**
- Neon Serverless PostgreSQL for production database hosting
- WebSocket-based connection protocol for serverless compatibility
- Connection pooling for efficient resource management

**Third-Party Services**
- FTP server integration via basic-ftp package for CSV import functionality
- External product API (placeholder implementation with mock data for SKU details)
- Cloudinary CDN for product image hosting

**UI Component Dependencies**
- Radix UI primitives for accessible, unstyled component foundations
- Lucide React for icon library
- class-variance-authority (CVA) for component variant management
- CMDK for command palette functionality

**Development Tools**
- Replit-specific plugins for development banner, error overlay, and cartographer integration
- ESBuild for production server bundling
- tsx for TypeScript execution in development

**Data Import Strategy**
- FTP connection supports secure/insecure modes with configurable credentials
- CSV parsing with validation and bulk insert operations
- Admin interface for triggering manual imports and viewing import results
- Salsify webhook integration (`/api/webhooks/salsify-import`):
  - Accepts two payload formats:
    1. Notification format (production): `{"product_feed_export_url": "https://...", "publication_status": "completed"}`
       - Webhook automatically downloads JSON from provided URL
       - Supports optional `brand` query parameter for filtering (e.g., `?key=xxx&brand=Neptune`)
    2. Direct data format (testing/legacy): `{"data": [...], "brand": "Neptune"}`
       - Accepts product data directly in payload
       - Brand parameter optional in both payload and query string
  - Filters products by inheritance level (only "Sellable" products imported, "Base" products ignored)
  - Extracts brand from each product's "Brand" attribute field (not from webhook parameter)
  - Optional brand filter parameter to import only products matching a specific brand
  - Single JSON file can contain mixed-brand products - each imported with correct brand
  - Error handling for download failures with 502 status and detailed error messages
- Webhook status tracking (`/api/admin/webhook-logs`):
  - Provides audit trail for all webhook import attempts in production
  - Tracks status progression: received → downloading → parsing → importing → succeeded/failed
  - Logs timing (duration_ms), source IP, payload type (notification/direct), locale, and brand
  - Captures import counts (products, localized products, assets, documents)
  - Records error messages for failed imports
  - GET endpoint returns up to 100 most recent logs, sorted by received_at descending
  - Useful for production monitoring since server logs are not directly accessible
- Deterministic ID generation ensures import idempotency:
  - Product assets use pattern: `${sku}-${brand}-${assetType}`
  - Product documents use pattern: `${sku}-${brand}-${documentType}-${salsifyId || name}`
  - Re-importing identical data updates existing records instead of creating duplicates
  - Prevents constraint violations in high-throughput scenarios

**Serial Number History Tracking**
- Supports serial number reassignment: same serial can be mapped to different SKUs/brands over time
- Idempotent imports: re-importing the same ERP file never creates duplicates
- Date Scanned column (required): tracks when each serial was assigned to a SKU
- Unique constraint: (serial_number, sku, brand, date_scanned) ensures data integrity
- Lookup always returns most recent assignment: ORDER BY date_scanned DESC, created_at DESC
- CSV format: Brand, SKU, Serial Number, Date Scanned (header row required)
- Date formats supported: YYYY/MM/DD, YYYY-MM-DD, MM/DD/YYYY

**Caching Strategy**
- Product data cached in database after initial API fetch
- 24-hour TTL for cache entries
- Automatic cache clearing for expired entries
- Reduces external API calls and improves response times

**Document Download System**
- Uses Cloudinary's `fl_attachment` transformation parameter for direct downloads
- Documents display the document TYPE (e.g., "Technical Drawing") in the UI as link text
- Downloads preserve the original filename via `fl_attachment:filename` URL transformation
- `addCloudinaryAttachment()` helper function transforms URLs with robust edge case handling:
  - Skips URLs that already contain `fl_attachment`
  - Falls back to URL-derived filename if document name is missing
  - Sanitizes filenames for Cloudinary compatibility (alphanumeric, hyphens, underscores)
  - Gracefully handles non-Cloudinary URLs by returning them unmodified
- Direct CDN links for optimal performance (no server proxy required)

**Field Formatting System**
- Automatic field label cleanup (removes unit suffixes like "(in.)" from display)
- Intelligent measurement value formatting for inch-based fields
- Decimal-to-fraction conversion with 1/16" precision (45.25 → 45 1/4")
- Detection based on field name patterns (fields containing "(in.)")
- Centralized formatting logic in `client/src/lib/formatters.ts`

**Product Display Sections**
- Product Specifications: Organized by field mapping configuration into accordion sections
- Documents: Single unified section displaying all documents from product_documents table (Installation Guides, Technical Drawings, Specification Sheets, etc.)
  - Supports multiple documents of the same type (e.g., multiple Technical Drawings per product)
  - Each document displays as a separate downloadable link
- Maintenance and Care: Brand-specific maintenance webpage links configured in brands.ts
- Additional Information: Dynamic product-specific links to brand website
  - Conditionally displayed: only appears when "Brand Website URL" attribute exists in Salsify data
  - URL is per-product (not per-brand), extracted from Salsify "Brand Website URL" field
  - Section is completely hidden when URL is not present

**Data Architecture**
- No external product API - all data sourced from PostgreSQL database
- Product data imported via Salsify webhooks or FTP CSV imports
- Service layer (productApi.ts) fetches from database only
- Salsify parser supports arrays for document fields (Technical Drawing, Installation Guides, Tech Data Sheet, etc.)
- Multiple documents of the same type are all imported and displayed
- Supported Salsify fields include: Short Product Name, Product Category, UPC (displayed in Product Specifications), Tech Data Sheet (downloadable document), plus all standard attributes stored in JSONB column

**Multi-Language Localization**
- Supports three locales: en-US (English US), en-CA (English Canada), fr-CA (French Canada)
- Translation child-table strategy: master tables (products, product_documents) remain locale-neutral
- Companion tables (products_localized, product_documents_localized) store translations with (sku, brand, locale) composite key
- Locale fallback chain implemented in storage layer: fr-CA → en-CA → en-US (recursive lookup)
- Salsify webhook accepts `?locale=` query parameter to specify import language (defaults to en-US)
- Frontend locale context (use-locale.tsx) with LocaleSelector component for manual language switching
- API endpoints accept `?locale=` query parameter for locale-specific data retrieval
- Cache layer includes locale in composite key (sku, brand, locale) to prevent cross-locale contamination

**UI Translation System**
- Lightweight custom translation hook (client/src/hooks/use-locale.tsx) - no heavy i18n library dependencies
- Static UI strings stored in client/src/lib/translations.ts with flat, typed keys for type safety
- useTranslation() hook returns t() function that maps keys to locale-specific strings
- All UI elements translate when locale changes: section headers, labels, link text, error messages, loading states
- Accessibility attributes (aria-labels, alt text) also translate for complete localization
- LocaleSelector component shows short codes (EN-US, EN-CA, FR-CA) with full translated labels in dropdown