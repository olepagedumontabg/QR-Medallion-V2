# Automation and Workflows

Documentation for all automated data pipelines, scheduled jobs, webhook integrations, and import workflows.

---

## Table of Contents

- [Overview](#overview)
- [Nightly FTP Import](#nightly-ftp-import)
- [Salsify PIM Webhooks](#salsify-pim-webhooks)
- [Import Monitoring via Webhook Logs](#import-monitoring-via-webhook-logs)
- [Analytics Pipeline](#analytics-pipeline)
- [Cache Invalidation Workflow](#cache-invalidation-workflow)
- [Manual Triggers (Admin Dashboard)](#manual-triggers-admin-dashboard)
- [Debugging Workflows](#debugging-workflows)

---

## Overview

QR Medallion V2 has three automated data pipelines that keep product and serial number data current without manual intervention:

| Workflow | Trigger | Data Imported |
|---|---|---|
| **FTP Import** | Nightly cron (11:45 PM EST) | Serial number → SKU/brand mappings from ERP CSV files |
| **Salsify Webhook** | On-demand (Salsify pushes) | Product catalog: names, specs, images, documents |
| **Manual Admin Import** | Admin dashboard action | Serial mappings (CSV paste, file upload, or FTP on-demand) |

All imports are logged to the `webhook_logs` database table and visible in the admin dashboard.

---

## Nightly FTP Import

### What It Does

Every night at 11:45 PM Eastern Time, the application connects to a configured FTP server, downloads one or more CSV files, and upserts serial number → SKU/brand mapping records into the `serial_mappings` table.

### Scheduler (`server/services/scheduler.ts`)

```typescript
import cron from 'node-cron';
import { runFtpImport } from './ftpImport';

// Runs at 23:45 every day
cron.schedule('45 23 * * *', async () => {
  await runFtpImport();
}, { timezone: 'America/New_York' });
```

The scheduler is initialized in `server/index.ts` at process startup. It runs in-process (no separate worker).

### Configuration

All FTP parameters are read from environment variables:

| Variable | Example | Description |
|---|---|---|
| `FTP_HOST` | `ftp.supplier.com` | FTP server hostname or IP |
| `FTP_USER` | `qr_import_user` | FTP login username |
| `FTP_PASSWORD` | `secret` | FTP login password |
| `FTP_PATH` | `/exports/serials/` | Remote directory containing CSV files |
| `FTP_FILENAMES` | `brand_a.csv,brand_b.csv` | Comma-separated list of files to download |

### Import Logic (`server/services/ftpImport.ts`)

```
1. Open FTP connection to FTP_HOST
2. Navigate to FTP_PATH directory
3. For each filename in FTP_FILENAMES:
   a. Download file to in-memory buffer
   b. Parse CSV (detect column headers, apply alias mapping)
   c. Handle scientific notation serial numbers
   d. Batch upsert into serial_mappings table
      (UNIQUE constraint prevents duplicates)
4. Log total records processed / imported to webhook_logs
5. Close FTP connection
```

### CSV Column Alias Mapping

The importer accepts flexible CSV column headers from different ERP systems:

| Canonical Name | Accepted Aliases |
|---|---|
| `serial_number` | `serial`, `serialnumber`, `Serial Number`, `SERIAL`, `Serial_Number` |
| `sku` | `SKU`, `model`, `model_number`, `part_number`, `PartNumber` |
| `brand` | `Brand`, `BRAND`, `manufacturer`, `Manufacturer` |
| `date_scanned` | `date`, `scan_date`, `Date Scanned`, `dateScanned` |

**Example valid CSV**:
```csv
Serial Number,SKU,Brand,Date Scanned
ABC123456,AM-TUB-001,american_standard,2024-01-15
DEF789012,MX-SHOWER-200,maax,2024-01-15
```

### Scientific Notation Handling

Some ERP exports represent long serial numbers in scientific notation. The importer detects the `E+` pattern and converts to a full integer string:

```
Input:  1.23456789E+11
Output: 123456789000
```

---

## Salsify PIM Webhooks

### What It Does

Salsify (the Product Information Manager) pushes product catalog updates to the application via HTTP webhooks whenever product data changes. This keeps names, specifications, images, and document links synchronized.

### Webhook Endpoint

```
POST /api/webhooks/salsify-import
```

**Authentication**: Query parameter `?key=` must match `SALSIFY_WEBHOOK_KEY` environment variable. Requests with missing or incorrect keys receive `401 Unauthorized`.

**Locale Targeting**: The `?locale=` parameter routes data to the correct localized table:

```
POST /api/webhooks/salsify-import?key=SECRET&locale=en-US   → products + products_localized (en-US)
POST /api/webhooks/salsify-import?key=SECRET&locale=fr-CA   → products_localized (fr-CA)
POST /api/webhooks/salsify-import?key=SECRET&locale=en-CA   → products_localized (en-CA)
```

### Supported Payload Formats

**Format 1 — Notification URL** (Salsify sends a download link):

```json
{
  "url": "https://app.salsify.com/api/orgs/org-id/exports/export-id/download",
  "completed_at": "2024-01-15T12:00:00Z"
}
```

The server downloads the full product export from this URL.

**Format 2 — Direct Data** (Salsify embeds product JSON):

```json
{
  "products": [
    {
      "salsify:id": "PROD-001",
      "salsify:parent_id": null,
      "salsify:name": "Acrylic Bathtub",
      "Brand": "american_standard",
      "SKU": "AM-TUB-001",
      "Color": "White",
      "salsify:digital_assets": [...]
    }
  ]
}
```

### Processing Flow

```
POST /api/webhooks/salsify-import
  │
  ├── 1. Validate ?key= parameter
  ├── 2. INSERT webhook_logs (status: 'received')
  ├── 3. Return 202 Accepted  ←── Salsify receives this immediately
  │
  └── (async) Background processing:
        ├── 4. Detect payload format
        ├── 5. Fetch export if notification URL
        │      UPDATE webhook_logs (status: 'downloading')
        ├── 6. Parse product hierarchy (parent → children)
        │      UPDATE webhook_logs (status: 'parsing')
        ├── 7. For each product:
        │      a. UPSERT products (sku, brand)
        │      b. UPSERT products_localized (sku, brand, locale)
        │      c. UPSERT product_assets (images)
        │      d. UPSERT product_documents (guides, specs)
        │      e. UPSERT product_documents_localized
        │      UPDATE webhook_logs (status: 'importing', recordsProcessed++)
        ├── 8. DELETE FROM api_cache WHERE sku IN (updated SKUs)
        └── 9. UPDATE webhook_logs (status: 'succeeded', completedAt)
              (or 'failed' + errorMessage on exception)
```

### Deduplication

Documents are deduplicated using a fingerprint of `(downloadUrl, locale)`. If a document with the same URL and locale already exists in the database, it is updated (not duplicated).

### Setting Up Salsify to Send Webhooks

1. In Salsify, navigate to **Channels → Webhooks**
2. Create a new webhook with:
   - **URL**: `https://yourdomain.com/api/webhooks/salsify-import?key=YOUR_SECRET&locale=en-US`
   - **Trigger**: "Product Export Completed" or "Product Updated"
3. Create separate webhooks for each locale (`en-US`, `en-CA`, `fr-CA`) pointing to the same endpoint with the appropriate `?locale=` parameter
4. Save `YOUR_SECRET` as `SALSIFY_WEBHOOK_KEY` in your environment variables

See [SALSIFY_SETUP.md](./SALSIFY_SETUP.md) for the complete Salsify-side configuration walkthrough.

### Testing a Salsify Webhook Locally

Use `curl` to simulate a Salsify payload against a locally running server:

```bash
# Format 1: Direct product data
curl -X POST "http://localhost:5000/api/webhooks/salsify-import?key=YOUR_SECRET&locale=en-US" \
  -H "Content-Type: application/json" \
  -d '{
    "products": [{
      "salsify:id": "TEST-001",
      "salsify:name": "Test Product",
      "Brand": "american_standard",
      "SKU": "TEST-SKU-001",
      "Color": "White"
    }]
  }'

# Expected response: 202 Accepted
# Check webhook_logs table for processing status
```

```bash
# Format 2: Notification URL (server will fetch from this URL)
curl -X POST "http://localhost:5000/api/webhooks/salsify-import?key=YOUR_SECRET&locale=en-US" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://your-salsify-export-url.com/download",
    "completed_at": "2024-01-15T12:00:00Z"
  }'
```

---

## Import Monitoring via Webhook Logs

### Database Table: `webhook_logs`

Every import (FTP, Salsify webhook, or manual trigger) writes to `webhook_logs`:

| Column | Type | Description |
|---|---|---|
| `id` | integer | Auto-increment primary key |
| `source` | text | `salsify`, `ftp`, or `manual` |
| `brand` | text | Brand key (if applicable) |
| `locale` | text | Locale code |
| `status` | text | Current status (see below) |
| `startedAt` | timestamp | Import start time |
| `completedAt` | timestamp | Import end time (null if in progress) |
| `duration` | integer | Duration in milliseconds |
| `recordsProcessed` | integer | Total records seen |
| `recordsImported` | integer | Records successfully written |
| `errorMessage` | text | Error details (null on success) |

### Status Values

| Status | Meaning |
|---|---|
| `received` | Webhook accepted, async processing starting |
| `downloading` | Fetching export from Salsify download URL |
| `parsing` | Parsing product JSON from export |
| `importing` | Writing records to database |
| `succeeded` | All records processed successfully |
| `failed` | Import failed; see `errorMessage` |

### Querying Logs

```bash
# Via Admin API (requires Auth0 session)
curl -H "Cookie: appSession=..." \
  "https://yourdomain.com/admin/api/webhook-logs?limit=20&offset=0"
```

```json
{
  "logs": [
    {
      "id": 42,
      "source": "salsify",
      "locale": "en-US",
      "status": "succeeded",
      "startedAt": "2024-01-15T12:00:00Z",
      "completedAt": "2024-01-15T12:00:45Z",
      "duration": 45000,
      "recordsProcessed": 150,
      "recordsImported": 148
    }
  ],
  "total": 156
}
```

---

## Analytics Pipeline

### Event Collection

Events are written to `analytics_events` table synchronously on each user action:

```
User action → React component → POST /api/analytics/track → INSERT analytics_events
```

Events are fire-and-forget from the client's perspective — a failed analytics write does not block the UI.

### Event Types

| Event | Fired When |
|---|---|
| `product_lookup` | Serial number successfully resolves to a product |
| `document_download` | User clicks a document download link |
| `warranty_click` | User clicks the warranty information link |

### Analytics Summary Endpoint

```
GET /admin/api/analytics
```

Returns aggregated data:

```json
{
  "totals": {
    "product_lookup": 1250,
    "document_download": 340,
    "warranty_click": 89
  },
  "byBrand": {
    "american_standard": { "product_lookup": 620, ... },
    "maax": { "product_lookup": 430, ... }
  },
  "daily": [
    { "date": "2024-01-15", "product_lookup": 45, ... }
  ]
}
```

---

## Cache Invalidation Workflow

The `api_cache` table has a 24-hour TTL. Cache rows are automatically stale after 24 hours and will be rebuilt on the next request.

### Automatic Invalidation (on import)

After any successful Salsify webhook import or FTP import, the system deletes all cache rows for affected products:

```sql
DELETE FROM api_cache WHERE sku = $1 AND brand = $2
```

This ensures the next product lookup fetches fresh data immediately after an import.

### Manual Invalidation (Admin Dashboard)

Admins can force cache invalidation for a specific product:

```bash
# Via Admin API
curl -X DELETE -H "Cookie: appSession=..." \
  "https://yourdomain.com/admin/api/cache/AM-TUB-001/american_standard"

# Response: 200 OK
{ "message": "Cache invalidated for AM-TUB-001 / american_standard" }
```

---

## Manual Triggers (Admin Dashboard)

All automated workflows can also be triggered manually from the `/admin` dashboard.

### Trigger FTP Import On-Demand

```
POST /admin/api/import-from-ftp
```

Runs the same FTP import logic as the nightly cron. Useful for testing FTP connectivity or importing new data immediately without waiting for the schedule.

### Bulk Serial Mapping Import (CSV Text)

```
POST /admin/api/import-serial-mappings
Content-Type: application/json

{
  "csvData": "serial_number,sku,brand\nABC123,AM-TUB-001,american_standard\n..."
}
```

### Single Serial Mapping

```
POST /admin/api/serial-mapping
Content-Type: application/json

{
  "serialNumber": "ABC123456",
  "sku": "AM-TUB-001",
  "brand": "american_standard",
  "dateScanned": "2024-01-15"
}
```

---

## Debugging Workflows

### Check Import Status

1. Open the admin dashboard at `/admin`
2. Click the **Webhook Logs** tab
3. Review the `status` column and `errorMessage` for failed imports

### Inspect Database Directly

```bash
# Connect to Neon PostgreSQL
psql $DATABASE_URL

# Check recent webhook logs
SELECT id, source, status, records_imported, error_message, started_at
FROM webhook_logs
ORDER BY started_at DESC
LIMIT 20;

# Check cache state for a product
SELECT sku, brand, locale, expires_at
FROM api_cache
WHERE sku = 'AM-TUB-001';

# Verify serial mapping exists
SELECT * FROM serial_mappings
WHERE serial_number = 'ABC123456';
```

### Manually Trigger the FTP Cron

The cron runs in-process. To test it without waiting for 11:45 PM:

```bash
# In development, hit the manual FTP import admin endpoint
curl -X POST -H "Cookie: appSession=..." \
  "http://localhost:5000/admin/api/import-from-ftp"
```

### Test Salsify Webhook Authentication

```bash
# Wrong key — expect 401
curl -X POST "http://localhost:5000/api/webhooks/salsify-import?key=WRONG" \
  -H "Content-Type: application/json" -d '{}'

# No key — expect 401
curl -X POST "http://localhost:5000/api/webhooks/salsify-import" \
  -H "Content-Type: application/json" -d '{}'
```

### Common Import Failures

| Symptom | Likely Cause | Fix |
|---|---|---|
| `status: failed`, error "FTP connection refused" | Wrong `FTP_HOST` or firewall | Verify FTP credentials and network access |
| `status: failed`, error "File not found" | Wrong `FTP_PATH` or `FTP_FILENAMES` | Check remote directory and filenames |
| `status: failed`, error "Unauthorized" on Salsify fetch | Salsify download URL expired | Re-trigger the Salsify export |
| Records processed but 0 imported | CSV header mismatch | Add aliases to column alias map in `ftpImport.ts` |
| Product data not updated after webhook | Cache not invalidated | Use the manual cache invalidation endpoint |
| Salsify webhook returning 401 | `SALSIFY_WEBHOOK_KEY` mismatch | Verify env var matches Salsify webhook URL |
