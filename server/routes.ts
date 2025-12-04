import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { lookupProductBySerial } from "./services/productApi";
import { importFromFtp, importFromCsvString, importMultipleFilesFromFtp, type FtpConfig } from "./services/ftpImport";
import { parseSalsifyWebhookLocalized } from "./services/salsifyParser";
import { SUPPORTED_LOCALES, DEFAULT_LOCALE, type SupportedLocale } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  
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

  // Serial mapping upload endpoint (accepts CSV content in request body)
  app.post("/api/admin/import-serial-mappings", async (req, res) => {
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
  
  // FTP import endpoint - imports serial mappings from configured FTP server
  // Reads configuration from secrets: FTP_HOST, FTP_USER, FTP_PASSWORD, FTP_PATH, FTP_FILENAMES
  app.post("/api/admin/import-from-ftp", async (req, res) => {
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
  app.post("/api/webhooks/salsify-import", async (req, res) => {
    const startTime = Date.now();
    let logId: number | undefined;
    
    // Get source IP for logging
    const sourceIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || 
                     req.socket.remoteAddress || 
                     'unknown';
    
    // Log immediately when ANY request hits this endpoint
    console.log(`[WEBHOOK] Request received at ${new Date().toISOString()}`);
    console.log(`[WEBHOOK] Method: ${req.method}, URL: ${req.originalUrl}`);
    console.log(`[WEBHOOK] Headers: ${JSON.stringify(req.headers)}`);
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
    
    try {
      // Create initial webhook log entry
      const logEntry = await storage.createWebhookLog({
        status: 'received',
        locale,
        brand: brandParam,
        downloadUrl,
        payloadType,
        sourceIp,
      });
      logId = logEntry.id;
      
      const webhookSecret = process.env.SALSIFY_WEBHOOK_KEY;
      
      if (!webhookSecret) {
        console.error("SALSIFY_WEBHOOK_KEY environment variable not set");
        await storage.updateWebhookLog(logId, { 
          status: 'failed', 
          errorMessage: 'SALSIFY_WEBHOOK_KEY not configured',
          durationMs: Date.now() - startTime 
        });
        return res.status(500).json({ error: "Webhook not configured" });
      }

      const providedSecret = req.query.key as string;
      
      if (providedSecret !== webhookSecret) {
        console.warn("Invalid webhook secret provided");
        await storage.updateWebhookLog(logId, { 
          status: 'failed', 
          errorMessage: 'Unauthorized - invalid webhook key',
          durationMs: Date.now() - startTime 
        });
        return res.status(401).json({ error: "Unauthorized" });
      }

      const directDataSchema = z.object({
        brand: z.string().optional(),
        data: z.any(),
      });

      let data: any;
      let brand: string | undefined;

      // Try parsing as notification first
      if (notificationResult.success) {
        // Update status to downloading
        await storage.updateWebhookLog(logId, { status: 'downloading' });
        
        // Notification format - download JSON from URL
        console.log(`Salsify webhook notification received, downloading from: ${notificationResult.data.product_feed_export_url}`);
        
        const downloadResponse = await fetch(notificationResult.data.product_feed_export_url);
        
        if (!downloadResponse.ok) {
          console.error(`Failed to download Salsify export: ${downloadResponse.status} ${downloadResponse.statusText}`);
          await storage.updateWebhookLog(logId, { 
            status: 'failed', 
            errorMessage: `Download failed: HTTP ${downloadResponse.status} ${downloadResponse.statusText}`,
            durationMs: Date.now() - startTime 
          });
          return res.status(502).json({ 
            error: "Failed to download product data",
            details: `HTTP ${downloadResponse.status}: ${downloadResponse.statusText}`
          });
        }

        // Get content type to help with debugging
        const contentType = downloadResponse.headers.get('content-type') || 'unknown';
        console.log(`Downloaded content-type: ${contentType}`);
        
        // Get the response as text first to help with error diagnosis
        const responseText = await downloadResponse.text();
        console.log(`Downloaded ${responseText.length} bytes from Salsify`);
        
        // Update status to parsing
        await storage.updateWebhookLog(logId, { status: 'parsing' });
        
        // Try to parse as JSON
        let downloadedData;
        try {
          downloadedData = JSON.parse(responseText);
        } catch (parseError) {
          console.error(`Failed to parse Salsify response as JSON. Content-Type: ${contentType}`);
          console.error(`First 500 chars of response: ${responseText.substring(0, 500)}`);
          await storage.updateWebhookLog(logId, { 
            status: 'failed', 
            errorMessage: `Parse failed: Content-Type ${contentType}. May be CSV instead of JSON.`,
            durationMs: Date.now() - startTime 
          });
          return res.status(502).json({
            error: "Failed to parse product data as JSON",
            details: `Content-Type: ${contentType}. The Salsify channel may be configured to export CSV instead of JSON.`,
            hint: "Please ensure your Salsify channel is configured to export JSON format, not CSV."
          });
        }
        
        data = downloadedData;
        brand = brandParam;
        
        console.log(`Successfully downloaded and parsed product data from Salsify`);
      } else {
        // Direct data format (legacy/testing)
        await storage.updateWebhookLog(logId, { status: 'parsing' });
        
        const directResult = directDataSchema.parse(req.body);
        data = directResult.data;
        // Brand can come from query string OR payload body (query string takes precedence)
        brand = brandParam || directResult.brand;
        
        console.log(`Processing direct data payload (legacy/testing mode)`);
      }

      // Update log with brand from data if not set from query
      if (brand && brand !== brandParam) {
        await storage.updateWebhookLog(logId, { brand });
      }

      console.log(`Starting Salsify import${brand ? ` for brand filter: ${brand}` : ' (all brands)'}, locale: ${locale}`);

      // Update status to importing
      await storage.updateWebhookLog(logId, { status: 'importing' });

      // Always use localized parsing for ALL locales (including en-US)
      // This ensures products_localized is populated for every locale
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

      console.log(`Salsify import completed in ${duration}ms:`, {
        brandFilter: brand || 'all',
        locale,
        productsImported: parsedData.products.length,
        localizedProductsImported: parsedData.localizedProducts.length,
        assetsImported: parsedData.assets.length,
        documentsImported: parsedData.documents.length,
        localizedDocumentsImported: parsedData.localizedDocuments.length,
      });

      res.json({
        success: true,
        locale,
        imported: {
          products: parsedData.products.length,
          localizedProducts: parsedData.localizedProducts.length,
          assets: parsedData.assets.length,
          documents: parsedData.documents.length,
          localizedDocuments: parsedData.localizedDocuments.length,
        },
        duration_ms: duration,
      });
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      // Update log with failure
      if (logId) {
        await storage.updateWebhookLog(logId, { 
          status: 'failed', 
          errorMessage,
          durationMs: duration 
        });
      }
      
      if (error instanceof z.ZodError) {
        console.error("Invalid webhook payload:", error.errors);
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      console.error("Error processing Salsify webhook:", error);
      res.status(500).json({ 
        error: "Internal server error",
        message: errorMessage
      });
    }
  });

  // Webhook logs endpoint - returns recent webhook import status for monitoring
  app.get("/api/admin/webhook-logs", async (req, res) => {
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

  // Document download proxy - forces download for cross-origin files
  app.get("/api/download", async (req, res) => {
    try {
      const url = req.query.url as string;
      const filename = req.query.filename as string;
      
      if (!url) {
        return res.status(400).json({ error: "URL parameter is required" });
      }

      // Fetch the file from the external URL (e.g., Cloudinary)
      const response = await fetch(url);
      
      if (!response.ok) {
        return res.status(response.status).json({ error: "Failed to fetch file" });
      }

      // Set headers to force download
      const contentType = response.headers.get('content-type') || 'application/pdf';
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${filename || 'document.pdf'}"`);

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

  const httpServer = createServer(app);

  return httpServer;
}
