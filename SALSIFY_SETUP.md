# Salsify Webhook Integration Setup Guide

This guide walks you through setting up the Salsify webhook integration for automated nightly product data imports into your serial number lookup application.

## Overview

The application receives product data from Salsify via webhook, stores it in a PostgreSQL (Neon) database, and displays it dynamically when users look up serial numbers. The system supports:

- **Automated imports**: Salsify sends JSON data nightly via webhook
- **Multi-brand support**: Neptune, Maax, DreamLine, SecureVision
- **Complete product data**: Specifications, images, documents, warranty info
- **Parent-child products**: Automatic consolidation of product variants
- **Transactional safety**: All imports are atomic (all-or-nothing)

## Step 1: Database Setup (Neon)

### Prerequisites
- You have a Neon PostgreSQL database already created
- The `DATABASE_URL` environment variable is set in Replit (already configured)

### Create Database Tables

Run these SQL statements in your Neon database console:

```sql
-- Products table: stores core product information from Salsify
CREATE TABLE IF NOT EXISTS products (
  sku VARCHAR PRIMARY KEY,
  salsify_id VARCHAR NOT NULL,
  parent_id VARCHAR,
  brand VARCHAR NOT NULL,
  product_name VARCHAR NOT NULL,
  attributes JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Product assets table: stores image URLs (lifestyle, crop, alternative images)
CREATE TABLE IF NOT EXISTS product_assets (
  id VARCHAR PRIMARY KEY,
  sku VARCHAR NOT NULL REFERENCES products(sku) ON DELETE CASCADE,
  asset_type VARCHAR NOT NULL,
  asset_name VARCHAR NOT NULL,
  asset_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- Product documents table: stores document URLs (installation guides, warranties, spec sheets)
CREATE TABLE IF NOT EXISTS product_documents (
  id VARCHAR PRIMARY KEY,
  sku VARCHAR NOT NULL REFERENCES products(sku) ON DELETE CASCADE,
  document_type VARCHAR NOT NULL,
  document_name VARCHAR NOT NULL,
  document_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_products_brand ON products(brand);
CREATE INDEX IF NOT EXISTS idx_products_parent_id ON products(parent_id);
CREATE INDEX IF NOT EXISTS idx_product_assets_sku ON product_assets(sku);
CREATE INDEX IF NOT EXISTS idx_product_documents_sku ON product_documents(sku);
```

### Verify Tables Created

Run this query to verify all tables were created successfully:

```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
  AND table_name IN ('products', 'product_assets', 'product_documents');
```

You should see all three tables listed.

## Step 2: Webhook Secret Setup (Replit)

The webhook endpoint requires authentication via a shared secret to prevent unauthorized imports.

### Add WEBHOOK_SECRET to Replit Secrets

1. Open your Replit project
2. Click on "Tools" → "Secrets" in the left sidebar
3. Click "New Secret"
4. Set the key to: `WEBHOOK_SECRET`
5. Set the value to a strong random string (e.g., `salsify_webhook_2024_secure_key_abc123xyz`)
6. Click "Add Secret"

**Important**: Save this secret value - you'll need to provide it to Salsify in the next step.

## Step 3: Salsify Webhook Configuration

Configure Salsify to send nightly product exports to your application.

### Webhook Endpoint URL

```
https://your-replit-app.replit.app/api/webhooks/salsify-import?key=YOUR_WEBHOOK_SECRET
```

Replace `your-replit-app` with your actual Replit app domain, and `YOUR_WEBHOOK_SECRET` with the actual secret value from your Replit Secrets.

### Webhook Settings

Configure these settings in Salsify:

| Setting | Value |
|---------|-------|
| **Method** | POST |
| **URL** | `https://your-replit-app.replit.app/api/webhooks/salsify-import?key=YOUR_SECRET_HERE` |
| **Content Type** | `application/json` |

**Note**: Replace `YOUR_SECRET_HERE` with the actual value from your Replit `WEBHOOK_SECRET`.

### Webhook Payload Format

The webhook should send a JSON payload with this structure:

```json
{
  "brand": "Neptune",
  "data": [
    {
      "salsify:id": "PROD123",
      "salsify:parent_id": null,
      "Product Name": "Luxury Bathtub Model X",
      "Sellable Part Number": "SKU-12345",
      "Product Length (in.)": "60",
      "Product Width (in.)": "32",
      "Product Height (in.)": "20",
      "Installation Guides": ["asset:guide123"],
      "Lifestyle Image": ["asset:img456"],
      "Crop Image": ["asset:img789"]
    }
  ]
}
```

**Important Fields:**
- `brand`: Must be one of: `Neptune`, `Maax`, `DreamLine`, `SecureVision`
- `data`: Array of product objects from Salsify export
- `salsify:id`: Unique Salsify product ID
- `salsify:parent_id`: For product variants (null for parent products)
- Asset references: Prefixed with `asset:` and resolved automatically

### Schedule Configuration

Set Salsify to send webhook:
- **Frequency**: Nightly (e.g., 2:00 AM EST)
- **Trigger**: After product export completes
- **Retry**: Enable automatic retry on failure (3 attempts recommended)

## Step 4: Field Mapping Configuration

The application uses a TypeScript configuration file to map Salsify attributes to accordion sections. This file acts as the single source of truth for how product specifications are organized.

### File Location

`server/config/fieldMapping.ts`

### Current Configuration

```typescript
export const fieldMapping: FieldMapping = {
  "Product Specifications": [
    "Product Name",
    "Sellable Part Number",
    "Product Length (in.)",
    "Product Width (in.)",
    "Product Height (in.)",
  ],
  "Technical Information": [
    "Bottom Bathing Well Length (in.)",
    "Bottom Bathing Well Width (in.)",
    "Deck Width (in.)",
  ],
  "Installation & Care": [],
  "Warranty Information": [],
  "Additional Information": [],
};
```

### How to Add New Fields

1. Open `server/config/fieldMapping.ts`
2. Add the Salsify attribute name (exactly as it appears in the JSON) to the appropriate section
3. Save the file - changes take effect immediately (no restart needed)
4. Restart the workflow if you want to be sure

**Example**: To add "Water Capacity (gal.)" to Product Specifications:

```typescript
"Product Specifications": [
  "Product Name",
  "Sellable Part Number",
  "Product Length (in.)",
  "Product Width (in.)",
  "Product Height (in.)",
  "Water Capacity (gal.)",  // ← Add here
],
```

### Special Fields (Handled Separately)

These fields are handled automatically and should NOT be added to the field mapping:

**Assets** (Images):
- Lifestyle Image
- Crop Image
- Alternative Image 01, 02, 03

**Documents**:
- Installation Guides
- Warranty Documentation
- Care Instructions
- Specification Sheet

These appear in the product detail page through dedicated sections (not accordions).

## Step 5: Testing the Integration

### Test Webhook Import

Use the provided test JSON file to verify the import works:

```bash
# From your terminal/command line:
curl -X POST "https://your-replit-app.replit.app/api/webhooks/salsify-import?key=your-secret-here" \
  -H "Content-Type: application/json" \
  -d @attached_assets/JSON\ Example\ Nevia_1762882035733.json
```

**Expected Response** (200 OK):

```json
{
  "success": true,
  "message": "Import completed successfully",
  "stats": {
    "productsImported": 1,
    "assetsImported": 3,
    "documentsImported": 1,
    "durationMs": 245
  }
}
```

### Verify Database Import

Check that the product was imported:

```sql
-- Check products table
SELECT sku, brand, product_name, attributes 
FROM products 
LIMIT 5;

-- Check assets were imported
SELECT sku, asset_type, asset_name 
FROM product_assets 
LIMIT 10;

-- Check documents were imported
SELECT sku, document_type, document_name 
FROM product_documents 
LIMIT 10;
```

### Test Product Lookup

1. Create a serial number mapping (if not already exists):

```bash
curl -X POST https://your-replit-app.replit.app/api/admin/serial-mappings \
  -H "Content-Type: application/json" \
  -d '{
    "serial_number": "TEST123",
    "sku": "SKU-12345",
    "brand": "Neptune"
  }'
```

2. Visit the product page:

```
https://your-replit-app.replit.app/TEST123
```

You should see:
- ✅ Brand header with Neptune color
- ✅ Product name and main image
- ✅ Accordion sections with specifications
- ✅ Installation guides and documents
- ✅ Additional product images

## Troubleshooting

### Webhook Returns 401 Unauthorized

**Cause**: Webhook secret mismatch or missing query parameter

**Solution**:
- Verify `WEBHOOK_SECRET` is set in Replit Secrets
- Confirm the webhook URL includes `?key=YOUR_SECRET` at the end
- Check that the key value exactly matches the Replit secret (URL-encode special characters if needed)

### Webhook Returns 400 Bad Request

**Cause**: Invalid JSON payload or missing required fields

**Solution**:
- Check Salsify webhook logs for the actual payload sent
- Verify `brand` field is one of: Neptune, Maax, DreamLine, SecureVision
- Ensure `data` is an array of product objects
- Verify products have `salsify:id` field

### Products Not Appearing in Lookup

**Cause**: Serial number not mapped to SKU, or SKU not in database

**Solution**:
1. Check if SKU exists in products table:
   ```sql
   SELECT * FROM products WHERE sku = 'YOUR-SKU-HERE';
   ```

2. Check if serial number is mapped:
   ```sql
   SELECT * FROM serial_mappings WHERE serial_number = 'YOUR-SERIAL-HERE';
   ```

3. Create mapping if missing (see Test Product Lookup above)

### Empty Accordion Sections

**Cause**: Salsify attribute names don't match field mapping configuration

**Solution**:
1. Check the actual attribute names in your database:
   ```sql
   SELECT sku, attributes FROM products LIMIT 1;
   ```

2. Update `server/config/fieldMapping.ts` to match the exact attribute names from Salsify

3. Restart the application workflow

### Asset/Document URLs Not Working

**Cause**: Digital asset IDs not resolved, or Salsify CDN issue

**Solution**:
- Verify asset references in Salsify use `asset:` prefix (e.g., `"asset:12345"`)
- Check that the parser correctly resolves these to URLs in product_assets/product_documents tables
- Confirm Cloudinary URLs are publicly accessible

## Monitoring & Logs

### View Import Logs

Check the Replit console for import logs:

```
Starting Salsify import for brand: Neptune
Salsify import completed in 245ms: {
  brand: 'Neptune',
  productsImported: 12,
  assetsImported: 48,
  documentsImported: 15
}
```

### Monitor Database Growth

Track database size over time:

```sql
SELECT 
  COUNT(*) as total_products,
  brand,
  MAX(updated_at) as last_import
FROM products 
GROUP BY brand;
```

## Maintenance

### Clear Old Cache Data

The old `api_cache` table can be deprecated once the JSON import system is reliable:

```sql
-- After confirming imports work for 1+ week
DROP TABLE IF EXISTS api_cache;
```

### Update Field Mappings

As Salsify adds new attributes:
1. Identify the new attribute name from an import
2. Add it to `server/config/fieldMapping.ts` in the appropriate section
3. No database changes needed - attributes are stored in JSONB

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Review Replit console logs during import
3. Verify database tables have correct data
4. Test with the provided JSON example file first

## Summary Checklist

- [ ] Created all three database tables in Neon
- [ ] Added `WEBHOOK_SECRET` to Replit Secrets
- [ ] Configured Salsify webhook with correct URL and secret header
- [ ] Tested webhook import with example JSON file
- [ ] Verified products appear in database
- [ ] Created serial number mappings for testing
- [ ] Confirmed product lookup page displays correctly
- [ ] Updated field mapping configuration for your specific attributes
