import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { lookupProductBySerial } from "./services/productApi";
import { importFromFtp, importFromCsvString, importMultipleFilesFromFtp, type FtpConfig } from "./services/ftpImport";
import { parseSalsifyWebhookLocalized } from "./services/salsifyParser";
import { SUPPORTED_LOCALES, DEFAULT_LOCALE, type SupportedLocale } from "@shared/schema";
import { availableBrands } from "./config/brands";
import { z } from "zod";

// Role-checking middleware for admin routes
const ADMIN_ROLE = 'QR Medallion Admin';
const ROLE_NAMESPACE = 'https://medallion.americanbathgroup.com/roles';

function requiresAdminRole(req: Request, res: Response, next: NextFunction) {
  // @ts-ignore - oidc is added by express-openid-connect
  if (!req.oidc?.isAuthenticated()) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  
  // @ts-ignore
  const user = req.oidc.user;
  const roles = user?.[ROLE_NAMESPACE] || [];
  
  if (!roles.includes(ADMIN_ROLE)) {
    return res.status(403).json({ 
      error: 'Access denied', 
      message: `This action requires the "${ADMIN_ROLE}" role` 
    });
  }
  
  next();
}

// Map country code to locale
function countryToLocale(countryCode: string): SupportedLocale {
  const countryMap: Record<string, SupportedLocale> = {
    'CA': 'en-CA',
    'US': 'en-US',
    'FR': 'fr-CA',
  };
  return countryMap[countryCode?.toUpperCase()] || DEFAULT_LOCALE;
}

export async function registerRoutes(app: Express): Promise<Server> {

  // Geolocation-based locale detection endpoint
  // Priority: Device preferences (Accept-Language) > Country geolocation > Default
  // This ensures Quebec users with French browsers get fr-CA, not en-CA
  app.get('/api/locale/detect', async (req: Request, res: Response) => {
    try {
      // FIRST: Check Accept-Language header (device/browser preferences take priority)
      // This respects user's explicit language choice
      const acceptLang = req.headers['accept-language'];
      if (acceptLang) {
        const languages = acceptLang.split(',').map(l => l.split(';')[0].trim());
        for (const lang of languages) {
          // French speakers (Quebec users) -> fr-CA
          if (lang.startsWith('fr')) {
            console.log(`Locale detection: Accept-Language contains French (${lang}) -> fr-CA`);
            return res.json({ locale: 'fr-CA', source: 'accept-language', language: lang });
          }
          // Explicit en-CA preference
          if (lang === 'en-CA') {
            console.log(`Locale detection: Accept-Language=en-CA -> en-CA`);
            return res.json({ locale: 'en-CA', source: 'accept-language', language: lang });
          }
        }
      }

      // SECOND: Check country geolocation as fallback for users without specific language preferences
      // Cloudflare CF-IPCountry header
      const cfCountry = req.headers['cf-ipcountry'] as string;
      if (cfCountry && cfCountry !== 'XX') {
        const locale = countryToLocale(cfCountry);
        console.log(`Locale detection: CF-IPCountry=${cfCountry} -> ${locale}`);
        return res.json({ locale, source: 'cloudflare', country: cfCountry });
      }

      // X-Country header (some CDNs/proxies set this)
      const xCountry = req.headers['x-country'] as string;
      if (xCountry) {
        const locale = countryToLocale(xCountry);
        console.log(`Locale detection: X-Country=${xCountry} -> ${locale}`);
        return res.json({ locale, source: 'x-country', country: xCountry });
      }

      // Default to en-US
      console.log(`Locale detection: No geo info found, defaulting to ${DEFAULT_LOCALE}`);
      return res.json({ locale: DEFAULT_LOCALE, source: 'default' });
    } catch (error) {
      console.error('Locale detection error:', error);
      return res.json({ locale: DEFAULT_LOCALE, source: 'error' });
    }
  });
  
  // Parse CSV for serial mappings with header mapping
  function parseSerialMappingsCsv(csvContent: string) {
    const lines = csvContent.split('\n').filter(line => line.trim());
    if (lines.length < 2) {
      throw new Error('CSV must contain at least a header row and one data row');
    }

    // Parse header row
    const headerLine = lines[0];
    const headers = headerLine.split(',').map(h => h.trim().toLowerCase());
    
    const requiredColumns = ['serial_number', 'sku', 'brand'];
    const missingColumns = requiredColumns.filter(col => !headers.includes(col));
    if (missingColumns.length > 0) {
      throw new Error(`Missing required columns: ${missingColumns.join(', ')}`);
    }

    // Parse data rows
    const records: any[] = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const values = line.split(',').map(v => v.trim());
      const record: any = {};
      
      headers.forEach((header, index) => {
        if (requiredColumns.includes(header)) {
          record[header] = values[index] || '';
        }
      });

      // Validate required fields
      if (!record.serial_number || !record.sku || !record.brand) {
        throw new Error(`Row ${i}: Missing required fields (serial_number, sku, brand)`);
      }

      // Parse date_scanned if present
      const dateIndex = headers.indexOf('date_scanned');
      const dateValue = dateIndex >= 0 ? values[dateIndex] : null;
      const dateScanned = dateValue ? new Date(dateValue) : new Date();

      records.push({
        serialNumber: record.serial_number,
        sku: record.sku,
        brand: record.brand,
        dateScanned,
      });
    }

    return records;
  }

  // Get available brands for dropdown (protected)
  app.get("/admin/api/brands", requiresAdminRole, (_req, res) => {
    res.json({ brands: availableBrands });
  });

  // Create a single serial mapping manually (protected)
  app.post("/admin/api/serial-mapping", requiresAdminRole, async (req, res) => {
    try {
      const bodySchema = z.object({
        brand: z.string().min(1, "Brand is required"),
        sku: z.string().min(1, "SKU is required"),
        serialNumber: z.string().min(1, "Serial number is required"),
        dateScanned: z.string().transform((val) => new Date(val)),
      });

      const parsed = bodySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ 
          success: false, 
          error: parsed.error.errors.map(e => e.message).join(', ') 
        });
      }

      const { brand, sku, serialNumber, dateScanned } = parsed.data;

      const mapping = await storage.createSerialMapping({
        serialNumber,
        sku,
        brand,
        dateScanned,
      });

      res.json({
        success: true,
        message: `Serial mapping created successfully`,
        mapping,
      });
    } catch (error) {
      console.error('Error creating serial mapping:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  // Serial mapping upload endpoint (accepts CSV content in request body) (protected)
  app.post("/admin/api/import-serial-mappings", requiresAdminRole, async (req, res) => {
    try {
      const bodySchema = z.object({
        csvContent: z.string(),
      });

      const { csvContent } = bodySchema.parse(req.body);
      const mappings = parseSerialMappingsCsv(csvContent);

      if (mappings.length === 0) {
        return res.status(400).json({ error: 'No valid records found in CSV' });
      }

      const imported = await storage.createSerialMappingsBulk(mappings);

      res.json({
        success: true,
        recordsProcessed: mappings.length,
        recordsImported: imported,
        errors: [],
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Error importing serial mappings:', error);
      res.status(400).json({
        success: false,
        recordsProcessed: 0,
        recordsImported: 0,
        errors: [error instanceof Error ? error.message : 'Unknown error'],
        timestamp: new Date().toISOString(),
      });
    }
  });
  
  // FTP import endpoint - imports serial mappings from configured FTP server (protected)
  // Reads configuration from secrets: FTP_HOST, FTP_USER, FTP_PASSWORD, FTP_PATH, FTP_FILENAMES
  app.post("/admin/api/import-from-ftp", requiresAdminRole, async (req, res) => {
    try {
      console.log('Starting FTP import...');
      
      const result = await importMultipleFilesFromFtp();
      
      // Collect all errors (top-level + per-file errors)
      const allErrors = [
        ...result.errors,
        ...result.fileResults.flatMap(fr => fr.result.errors),
      ];
      
      // Determine appropriate response based on success/failure
      const successfulFiles = result.fileResults.filter(fr => fr.result.success).length;
      const failedFiles = result.fileResults.filter(fr => !fr.result.success).length;
      
      const responseBody = {
        success: result.success,
        message: result.success 
          ? `Successfully imported ${result.totalRecordsImported} serial mappings from ${successfulFiles} file(s)${failedFiles > 0 ? ` (${failedFiles} file(s) failed)` : ''}`
          : allErrors.length > 0 
            ? 'FTP import failed: ' + allErrors[0]
            : 'FTP import failed: No files were successfully imported',
        totalRecordsProcessed: result.totalRecordsProcessed,
        totalRecordsImported: result.totalRecordsImported,
        fileResults: result.fileResults.map(fr => ({
          filename: fr.filename,
          success: fr.result.success,
          recordsProcessed: fr.result.recordsProcessed,
          recordsImported: fr.result.recordsImported,
          errors: fr.result.errors,
        })),
        errors: allErrors,
        timestamp: result.timestamp.toISOString(),
      };
      
      // Return 400 only for complete failure (no files imported), 200 for success or partial success
      if (!result.success) {
        return res.status(400).json(responseBody);
      }
      
      res.json(responseBody);
    } catch (error) {
      console.error('Error in FTP import:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error during FTP import',
        errors: [error instanceof Error ? error.message : 'Unknown error'],
        timestamp: new Date().toISOString(),
      });
    }
  });
  
  // Serial lookup endpoint - supports optional ?locale= query parameter
  app.get("/api/products/:serialNumber", async (req, res) => {
    try {
      const { serialNumber } = req.params;
      
      if (!serialNumber || serialNumber.trim() === '') {
        return res.status(400).json({ error: "Serial number is required" });
      }

      // Parse locale from query parameter, validate, and default to en-US
      const localeParam = req.query.locale as string | undefined;
      const locale: SupportedLocale = localeParam && SUPPORTED_LOCALES.includes(localeParam as SupportedLocale) 
        ? (localeParam as SupportedLocale) 
        : DEFAULT_LOCALE;

      const product = await lookupProductBySerial(serialNumber.trim(), locale);
      
      if (!product) {
        return res.status(404).json({ error: "Product not found" });
      }

      res.json(product);
    } catch (error) {
      console.error("Error looking up product:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Endpoint to manually add serial mappings (for testing)
  app.post("/api/serial-mappings", async (req, res) => {
    try {
      const bodySchema = z.object({
        serialNumber: z.string(),
        sku: z.string(),
        brand: z.string(),
      });

      const parsed = bodySchema.parse(req.body);
      const mapping = await storage.createSerialMapping({
        ...parsed,
        dateScanned: new Date(),
      });
      
      res.json(mapping);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      console.error("Error creating serial mapping:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Clear expired cache (can be called by cron job or admin)
  app.post("/api/cache/clear-expired", async (req, res) => {
    try {
      await storage.clearExpiredCache();
      res.json({ message: "Expired cache cleared successfully" });
    } catch (error) {
      console.error("Error clearing cache:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // FTP import endpoint
  app.post("/api/ftp/import", async (req, res) => {
    try {
      const configSchema = z.object({
        host: z.string(),
        port: z.number(),
        user: z.string(),
        password: z.string(),
        secure: z.boolean().optional(),
        remotePath: z.string(),
      });

      const { remotePath, ...ftpConfig } = configSchema.parse(req.body);
      const result = await importFromFtp(ftpConfig as FtpConfig, remotePath);
      
      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      console.error("Error importing from FTP:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Manual CSV import endpoint (for testing or file uploads)
  app.post("/api/import/csv", async (req, res) => {
    try {
      const bodySchema = z.object({
        csvContent: z.string(),
      });

      const { csvContent } = bodySchema.parse(req.body);
      const result = await importFromCsvString(csvContent);
      
      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      console.error("Error importing CSV:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Webhook health check - use GET to test connectivity without auth
  // Salsify or any external service can hit this to verify the endpoint is reachable
  app.get("/api/webhooks/salsify-import", (req, res) => {
    console.log(`[WEBHOOK] Health check received at ${new Date().toISOString()}`);
    res.json({
      status: "ok",
      endpoint: "/api/webhooks/salsify-import",
      method: "POST required for imports",
      timestamp: new Date().toISOString(),
      message: "Webhook endpoint is reachable. Send POST request with Salsify data to import.",
    });
  });

  // Salsify webhook endpoint for product data imports
  // Supports optional ?locale= query parameter (e.g., ?locale=fr-CA)
  // IMPORTANT: Responds immediately with 202 Accepted to prevent Salsify timeouts,
  // then processes the import asynchronously in the background.
  app.post("/api/webhooks/salsify-import", async (req, res) => {
    const startTime = Date.now();
    
    // Get source IP for logging
    const sourceIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || 
                     req.socket.remoteAddress || 
                     'unknown';
    
    // Log immediately when ANY request hits this endpoint
    console.log(`[WEBHOOK] Request received at ${new Date().toISOString()}`);
    console.log(`[WEBHOOK] Method: ${req.method}, URL: ${req.originalUrl}`);
    console.log(`[WEBHOOK] Body type: ${typeof req.body}, Body: ${JSON.stringify(req.body).substring(0, 500)}`);
    
    // Determine payload type early for logging
    const notificationSchema = z.object({
      product_feed_export_url: z.string().url(),
      publication_status: z.string().optional(),
    });
    const notificationResult = notificationSchema.safeParse(req.body);
    const payloadType = notificationResult.success ? 'notification' : 'direct';
    const downloadUrl = notificationResult.success ? notificationResult.data.product_feed_export_url : undefined;
    
    // Parse locale early for logging
    const localeParam = req.query.locale as string | undefined;
    const locale: SupportedLocale = localeParam && SUPPORTED_LOCALES.includes(localeParam as SupportedLocale) 
      ? (localeParam as SupportedLocale) 
      : DEFAULT_LOCALE;
    const brandParam = req.query.brand as string | undefined;
    
    // Quick auth check before doing anything else
    const webhookSecret = process.env.SALSIFY_WEBHOOK_KEY;
    if (!webhookSecret) {
      console.error("SALSIFY_WEBHOOK_KEY environment variable not set");
      return res.status(500).json({ error: "Webhook not configured" });
    }
    
    const providedSecret = req.query.key as string;
    if (providedSecret !== webhookSecret) {
      console.warn("Invalid webhook secret provided");
      return res.status(401).json({ error: "Unauthorized" });
    }

    // For notification payloads, check for duplicate processing
    if (downloadUrl) {
      // Extract base URL (without query params that might differ) for deduplication
      // We use the full URL since Salsify uses unique signed URLs
      const existingLogs = await storage.listWebhookLogs(20);
      const duplicateLog = existingLogs.find(log => 
        log.downloadUrl === downloadUrl && 
        log.locale === locale &&
        (log.status === 'succeeded' || log.status === 'importing' || log.status === 'downloading' || log.status === 'parsing')
      );
      
      if (duplicateLog) {
        console.log(`[WEBHOOK] Duplicate request detected for URL (log #${duplicateLog.id}, status: ${duplicateLog.status}). Acknowledging without reprocessing.`);
        return res.status(200).json({ 
          success: true, 
          message: "Already processing or completed",
          existingLogId: duplicateLog.id,
          existingStatus: duplicateLog.status
        });
      }
    }

    // Create initial webhook log entry
    let logId: number;
    try {
      const logEntry = await storage.createWebhookLog({
        status: 'received',
        locale,
        brand: brandParam,
        downloadUrl,
        payloadType,
        sourceIp,
      });
      logId = logEntry.id;
    } catch (err) {
      console.error("Failed to create webhook log:", err);
      return res.status(500).json({ error: "Failed to initialize webhook processing" });
    }

    // RESPOND IMMEDIATELY with 202 Accepted
    // This prevents Salsify from timing out and retrying
    res.status(202).json({
      accepted: true,
      logId,
      message: "Webhook received, processing in background",
      locale,
    });

    // Process the import asynchronously (no await - fire and forget)
    processWebhookAsync(logId, startTime, req.body, notificationResult, locale, brandParam).catch(err => {
      console.error(`[WEBHOOK] Background processing failed for log #${logId}:`, err);
    });
  });

  // Async background processor for Salsify webhooks
  async function processWebhookAsync(
    logId: number,
    startTime: number,
    body: any,
    notificationResult: z.SafeParseReturnType<{ product_feed_export_url: string; publication_status?: string }, { product_feed_export_url: string; publication_status?: string }>,
    locale: SupportedLocale,
    brandParam: string | undefined
  ) {
    const directDataSchema = z.object({
      brand: z.string().optional(),
      data: z.any(),
    });

    let data: any;
    let brand: string | undefined;

    try {
      // Try parsing as notification first
      if (notificationResult.success) {
        // Update status to downloading
        await storage.updateWebhookLog(logId, { status: 'downloading' });
        
        // Notification format - download JSON from URL
        console.log(`[WEBHOOK #${logId}] Downloading from: ${notificationResult.data.product_feed_export_url}`);
        
        const downloadResponse = await fetch(notificationResult.data.product_feed_export_url);
        
        if (!downloadResponse.ok) {
          console.error(`[WEBHOOK #${logId}] Download failed: ${downloadResponse.status} ${downloadResponse.statusText}`);
          await storage.updateWebhookLog(logId, { 
            status: 'failed', 
            errorMessage: `Download failed: HTTP ${downloadResponse.status} ${downloadResponse.statusText}`,
            durationMs: Date.now() - startTime 
          });
          return;
        }

        // Get content type to help with debugging
        const contentType = downloadResponse.headers.get('content-type') || 'unknown';
        console.log(`[WEBHOOK #${logId}] Downloaded content-type: ${contentType}`);
        
        // Get the response as text first to help with error diagnosis
        const responseText = await downloadResponse.text();
        console.log(`[WEBHOOK #${logId}] Downloaded ${responseText.length} bytes from Salsify`);
        
        // Update status to parsing
        await storage.updateWebhookLog(logId, { status: 'parsing' });
        
        // Try to parse as JSON
        let downloadedData;
        try {
          downloadedData = JSON.parse(responseText);
        } catch (parseError) {
          console.error(`[WEBHOOK #${logId}] Failed to parse as JSON. Content-Type: ${contentType}`);
          await storage.updateWebhookLog(logId, { 
            status: 'failed', 
            errorMessage: `Parse failed: Content-Type ${contentType}. May be CSV instead of JSON.`,
            durationMs: Date.now() - startTime 
          });
          return;
        }
        
        data = downloadedData;
        brand = brandParam;
        
        console.log(`[WEBHOOK #${logId}] Successfully downloaded and parsed product data`);
      } else {
        // Direct data format (legacy/testing)
        await storage.updateWebhookLog(logId, { status: 'parsing' });
        
        const directResult = directDataSchema.parse(body);
        data = directResult.data;
        // Brand can come from query string OR payload body (query string takes precedence)
        brand = brandParam || directResult.brand;
        
        console.log(`[WEBHOOK #${logId}] Processing direct data payload (legacy/testing mode)`);
      }

      // Update log with brand from data if not set from query
      if (brand && brand !== brandParam) {
        await storage.updateWebhookLog(logId, { brand });
      }

      console.log(`[WEBHOOK #${logId}] Starting import${brand ? ` for brand: ${brand}` : ' (all brands)'}, locale: ${locale}`);

      // Update status to importing
      await storage.updateWebhookLog(logId, { status: 'importing' });

      // Always use localized parsing for ALL locales (including en-US)
      const parsedData = parseSalsifyWebhookLocalized(data, brand || '', locale);

      await storage.importLocalizedProductData(parsedData);

      const duration = Date.now() - startTime;

      // Update log with success status and counts
      await storage.updateWebhookLog(logId, { 
        status: 'succeeded',
        productsCount: parsedData.products.length,
        localizedProductsCount: parsedData.localizedProducts.length,
        assetsCount: parsedData.assets.length,
        documentsCount: parsedData.documents.length + parsedData.localizedDocuments.length,
        durationMs: duration,
      });

      console.log(`[WEBHOOK #${logId}] Import completed in ${duration}ms:`, {
        brandFilter: brand || 'all',
        locale,
        productsImported: parsedData.products.length,
        localizedProductsImported: parsedData.localizedProducts.length,
        assetsImported: parsedData.assets.length,
        documentsImported: parsedData.documents.length,
        localizedDocumentsImported: parsedData.localizedDocuments.length,
      });
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      console.error(`[WEBHOOK #${logId}] Processing failed:`, error);
      
      await storage.updateWebhookLog(logId, { 
        status: 'failed', 
        errorMessage,
        durationMs: duration 
      });
    }
  }

  // Webhook logs endpoint - returns recent webhook import status for monitoring (protected)
  app.get("/admin/api/webhook-logs", requiresAdminRole, async (req, res) => {
    try {
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
      const logs = await storage.listWebhookLogs(limit);
      
      res.json({
        logs,
        count: logs.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error fetching webhook logs:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Analytics tracking endpoint - tracks product lookups, document downloads, warranty clicks
  app.post("/api/analytics/track", async (req, res) => {
    try {
      const { eventType, serialNumber, sku, brand, locale, documentType, documentName } = req.body;
      
      if (!eventType || !['product_lookup', 'document_download', 'warranty_click'].includes(eventType)) {
        return res.status(400).json({ error: "Invalid event type" });
      }

      const userAgent = req.headers['user-agent'] || null;

      await storage.trackEvent({
        eventType,
        serialNumber: serialNumber || null,
        sku: sku || null,
        brand: brand || null,
        locale: locale || null,
        documentType: documentType || null,
        documentName: documentName || null,
        userAgent,
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error tracking analytics event:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Analytics summary endpoint - returns usage metrics (protected)
  app.get("/admin/api/analytics", requiresAdminRole, async (req, res) => {
    try {
      const days = Math.min(parseInt(req.query.days as string) || 30, 365);
      const summary = await storage.getAnalyticsSummary(days);
      
      res.json({
        ...summary,
        period: `${days} days`,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error fetching analytics:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Document download proxy - forces download for cross-origin files
  app.get("/api/download", async (req, res) => {
    try {
      const url = req.query.url as string;
      const fallbackFilename = req.query.filename as string;
      
      if (!url) {
        return res.status(400).json({ error: "URL parameter is required" });
      }

      // Extract filename from fl_attachment parameter in URL if present
      // Format: /upload/fl_attachment:filename/...
      let downloadFilename = fallbackFilename || 'document.pdf';
      const flAttachmentMatch = url.match(/fl_attachment:([^\/]+)/);
      
      if (flAttachmentMatch && flAttachmentMatch[1]) {
        // Decode the filename from the URL and add extension if missing
        let extractedName = decodeURIComponent(flAttachmentMatch[1]);
        // If extracted name doesn't have an extension, try to get it from the URL path
        if (!extractedName.includes('.')) {
          const urlPath = new URL(url).pathname;
          const pathExt = urlPath.match(/\.([a-zA-Z0-9]+)$/);
          if (pathExt) {
            extractedName += `.${pathExt[1]}`;
          } else {
            extractedName += '.pdf'; // Default to PDF
          }
        }
        downloadFilename = extractedName;
      }

      // Fetch the file from the external URL (e.g., Cloudinary)
      const response = await fetch(url);
      
      if (!response.ok) {
        return res.status(response.status).json({ error: "Failed to fetch file" });
      }

      // Set headers to force download
      const contentType = response.headers.get('content-type') || 'application/pdf';
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${downloadFilename}"`);

      // Stream the file to the client
      if (response.body) {
        const reader = response.body.getReader();
        const stream = async () => {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            res.write(value);
          }
          res.end();
        };
        await stream();
      } else {
        res.status(500).json({ error: "No response body" });
      }
    } catch (error) {
      console.error("Error proxying download:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get parts list for a product by SKU
  app.get("/api/parts-list/:sku", async (req, res) => {
    try {
      const { sku } = req.params;
      const locale = (req.query.locale as string) || 'en-US';
      
      if (!sku || sku.trim() === '') {
        return res.status(400).json({ error: "SKU is required" });
      }

      // Fetch parts list for this SKU
      const partsList = await storage.getPartsListBySku(sku);
      
      if (!partsList) {
        return res.status(404).json({ error: "No parts list found for this SKU" });
      }

      // Fetch all parts for this parts list
      const parts = await storage.getPartsByPartsListId(partsList.id);
      
      // Fetch diagram pages for this parts list
      const diagramPages = await storage.getDiagramPagesByPartsListId(partsList.id);

      // Map locale to the correct name field
      const localizedParts = parts.map(part => {
        let name = part.nameEn; // Default to English
        if (locale.startsWith('fr') && part.nameFr) {
          name = part.nameFr;
        } else if (locale.startsWith('es') && part.nameEs) {
          name = part.nameEs;
        }
        
        return {
          id: part.id,
          partNumber: part.partNumber,
          name,
          nameEn: part.nameEn,
          nameFr: part.nameFr,
          nameEs: part.nameEs,
          defaultQuantity: part.defaultQuantity,
          isOptional: part.isOptional === 1,
          imageUrl: part.imageUrl,
          diagramPage: part.diagramPage,
          hotspot: part.hotspotX && part.hotspotY ? {
            x: part.hotspotX,
            y: part.hotspotY,
            width: part.hotspotWidth || 5,
            height: part.hotspotHeight || 5,
          } : null,
        };
      });

      res.json({
        id: partsList.id,
        sku: partsList.sku,
        brand: partsList.brand,
        name: partsList.name,
        diagramPages: diagramPages.map(page => ({
          pageNumber: page.pageNumber,
          imageUrl: page.imageUrl,
        })),
        parts: localizedParts,
      });
    } catch (error) {
      console.error("Error fetching parts list:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
