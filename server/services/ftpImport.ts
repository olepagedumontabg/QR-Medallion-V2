import * as ftp from 'basic-ftp';
import { storage } from '../storage';
import type { InsertSerialMapping } from '@shared/schema';

export interface FtpConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  secure?: boolean;
}

export interface ImportResult {
  success: boolean;
  recordsProcessed: number;
  recordsImported: number;
  errors: string[];
  warnings?: string[];
  skippedLines?: number;
  timestamp: Date;
  filesProcessed?: string[];
}

interface ParseResult {
  mappings: InsertSerialMapping[];
  lineErrors: string[];
}

export interface MultiFileImportResult {
  success: boolean;
  totalRecordsProcessed: number;
  totalRecordsImported: number;
  fileResults: { filename: string; result: ImportResult }[];
  errors: string[];
  timestamp: Date;
}

/**
 * Column alias configuration for flexible CSV header matching
 * Each field maps to an array of acceptable column names (case-insensitive)
 * 
 * ERP Column Mappings:
 * - Brand Name → Brand
 * - Material → SKU
 * - QR Code ID → Serial Number
 * - Created on → Date Scanned
 */
const COLUMN_ALIASES: Record<string, string[]> = {
  brand: ['brand', 'brand name', 'brand_name', 'brandname'],
  sku: ['sku', 'material', 'item', 'product', 'product_code', 'productcode', 'item_number', 'itemnumber'],
  serial: ['serial', 'serial_number', 'serialnumber', 'serial number', 'qr code id', 'qr_code_id', 'qrcodeid', 'qr code', 'qrcode', 'medallion', 'medallion_id'],
  date: ['date', 'date_scanned', 'datescanned', 'date scanned', 'created on', 'created_on', 'createdon', 'scan date', 'scan_date', 'scandate', 'production date', 'production_date', 'productiondate', 'created'],
};

/**
 * Find column index by checking against all aliases for a field
 * Returns -1 if no matching column found
 */
function findColumnIndex(headers: string[], field: keyof typeof COLUMN_ALIASES): number {
  const aliases = COLUMN_ALIASES[field];
  const normalizedHeaders = headers.map(h => h.toLowerCase().trim());
  
  for (const alias of aliases) {
    // First try exact match
    const exactIdx = normalizedHeaders.findIndex(h => h === alias);
    if (exactIdx !== -1) return exactIdx;
  }
  
  // Then try partial match (contains) - but skip empty headers
  for (const alias of aliases) {
    const partialIdx = normalizedHeaders.findIndex(h => 
      h.length > 0 && (h.includes(alias) || alias.includes(h))
    );
    if (partialIdx !== -1) return partialIdx;
  }
  
  return -1;
}

/**
 * Normalize brand name to proper case (e.g., "NEPTUNE" → "Neptune", "DREAMLINE" → "Dreamline")
 * Handles multi-word brands like "AMERICAN BATH" → "American Bath"
 */
function normalizeBrandName(brand: string): string {
  if (!brand) return brand;
  
  return brand
    .toLowerCase()
    .split(/[\s-]+/) // Split on spaces or hyphens
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' '); // Rejoin with spaces (adjust if hyphenated brands needed)
}

/**
 * Ensure value is treated as a string, preventing scientific notation
 * Handles cases where CSV parsers might interpret large numbers
 */
function ensureString(value: string): string {
  if (!value) return value;
  
  const trimmed = value.trim();
  
  // Check if the value looks like scientific notation (e.g., "1.35E+12")
  const scientificMatch = trimmed.match(/^(\d+\.?\d*)[eE]([+-]?\d+)$/);
  if (scientificMatch) {
    // Convert scientific notation back to full number string
    const num = parseFloat(trimmed);
    if (!isNaN(num)) {
      // Use toFixed with enough precision, then remove trailing zeros
      return num.toLocaleString('fullwide', { useGrouping: false });
    }
  }
  
  return trimmed;
}

/**
 * Parse date string in various formats to UTC timestamp
 * Supports: YYYYMMDD, YYYY/MM/DD, YYYY-MM-DD, MM/DD/YYYY, DD.MM.YYYY
 */
function parseDate(dateStr: string): Date | null {
  if (!dateStr || !dateStr.trim()) return null;
  
  const trimmed = dateStr.trim();
  
  // Try YYYYMMDD format (ERP format - no separators)
  const compactMatch = trimmed.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compactMatch) {
    const [, year, month, day] = compactMatch;
    return new Date(Date.UTC(parseInt(year), parseInt(month) - 1, parseInt(day)));
  }
  
  // Try YYYY/MM/DD or YYYY-MM-DD format
  const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return new Date(Date.UTC(parseInt(year), parseInt(month) - 1, parseInt(day)));
  }
  
  // Try MM/DD/YYYY format
  const usMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (usMatch) {
    const [, month, day, year] = usMatch;
    return new Date(Date.UTC(parseInt(year), parseInt(month) - 1, parseInt(day)));
  }
  
  // Try DD.MM.YYYY format (European)
  const euMatch = trimmed.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (euMatch) {
    const [, day, month, year] = euMatch;
    return new Date(Date.UTC(parseInt(year), parseInt(month) - 1, parseInt(day)));
  }
  
  // Try standard Date parsing as fallback
  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) {
    return parsed;
  }
  
  return null;
}

/**
 * Parse CSV line into serial mapping using flexible column aliases
 * Supports various header names from different ERP systems
 */
function parseCsvLine(
  line: string, 
  lineNumber: number, 
  headers: string[] | null
): InsertSerialMapping | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) {
    return null; // Skip empty lines and comments
  }

  const parts = trimmed.split(',').map(p => p.trim());
  
  // If we have headers, use flexible alias matching
  if (headers) {
    const brandIdx = findColumnIndex(headers, 'brand');
    const skuIdx = findColumnIndex(headers, 'sku');
    const serialIdx = findColumnIndex(headers, 'serial');
    const dateIdx = findColumnIndex(headers, 'date');
    
    
    if (brandIdx === -1) {
      throw new Error(`Line ${lineNumber}: Missing required column for Brand. Expected one of: ${COLUMN_ALIASES.brand.join(', ')}`);
    }
    if (skuIdx === -1) {
      throw new Error(`Line ${lineNumber}: Missing required column for SKU. Expected one of: ${COLUMN_ALIASES.sku.join(', ')}`);
    }
    if (serialIdx === -1) {
      throw new Error(`Line ${lineNumber}: Missing required column for Serial Number. Expected one of: ${COLUMN_ALIASES.serial.join(', ')}`);
    }
    
    const rawBrand = parts[brandIdx];
    const rawSku = parts[skuIdx];
    const rawSerialNumber = parts[serialIdx];
    const dateScannedStr = dateIdx !== -1 ? parts[dateIdx] : null;
    
    if (!rawBrand || !rawSku || !rawSerialNumber) {
      throw new Error(`Line ${lineNumber}: Missing required field values`);
    }
    
    // Normalize brand name (NEPTUNE → Neptune)
    const brand = normalizeBrandName(rawBrand);
    
    // Ensure SKU and serial number are treated as strings (prevent scientific notation)
    const sku = ensureString(rawSku);
    const serialNumber = ensureString(rawSerialNumber);
    
    if (!dateScannedStr || !dateScannedStr.trim()) {
      throw new Error(`Line ${lineNumber}: Date column is required but missing or empty. Expected one of: ${COLUMN_ALIASES.date.join(', ')}`);
    }
    
    const dateScanned = parseDate(dateScannedStr);
    if (!dateScanned) {
      throw new Error(`Line ${lineNumber}: Invalid date format: "${dateScannedStr}". Expected: YYYYMMDD, YYYY/MM/DD, YYYY-MM-DD, MM/DD/YYYY, or DD.MM.YYYY`);
    }
    
    return {
      brand,
      sku,
      serialNumber,
      dateScanned,
    };
  }
  
  // Legacy format without headers is no longer supported
  throw new Error(`Line ${lineNumber}: CSV must include a header row. Supported column names: Brand, SKU/Material, Serial Number/QR Code ID, Date/Created On`);
}

/**
 * Check if a line looks like a header row by checking for known column aliases
 */
function isHeaderLine(line: string): boolean {
  const lowerLine = line.toLowerCase();
  // Check if line contains any of our known column aliases
  const allAliases = Object.values(COLUMN_ALIASES).flat();
  return allAliases.some(alias => lowerLine.includes(alias));
}

/**
 * Parse CSV content into serial mappings
 * Uses flexible column alias matching for ERP compatibility
 */
function parseCsvContent(content: string): ParseResult {
  const lines = content.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  const mappings: InsertSerialMapping[] = [];
  const lineErrors: string[] = [];
  
  if (lines.length === 0) {
    return { mappings, lineErrors };
  }
  
  // Check if first line is a header using our alias detection
  const firstLine = lines[0];
  const hasHeader = isHeaderLine(firstLine);
  
  if (!hasHeader) {
    throw new Error('CSV must include a header row with column names. Supported columns: Brand, SKU/Material, Serial Number/QR Code ID, Date/Created On');
  }
  
  const headers = firstLine.split(',').map(h => h.trim());
  console.log(`Detected CSV headers: ${headers.join(', ')}`);

  // Validate required header columns up-front so structural problems fail loudly
  // instead of being silently absorbed into per-line warnings.
  const missingColumns: string[] = [];
  if (findColumnIndex(headers, 'brand') === -1) missingColumns.push('Brand');
  if (findColumnIndex(headers, 'sku') === -1) missingColumns.push('SKU/Material');
  if (findColumnIndex(headers, 'serial') === -1) missingColumns.push('Serial Number/QR Code ID');
  if (findColumnIndex(headers, 'date') === -1) missingColumns.push('Date/Created On');
  if (missingColumns.length > 0) {
    throw new Error(`CSV is missing required column(s): ${missingColumns.join(', ')}. Detected headers: ${headers.join(', ')}`);
  }

  for (let i = 1; i < lines.length; i++) {
    try {
      const mapping = parseCsvLine(lines[i], i + 1, headers);
      if (mapping) {
        mappings.push(mapping);
      }
    } catch (error) {
      lineErrors.push(error instanceof Error ? error.message : String(error));
    }
  }
  
  // Deduplicate exact matches before import
  const seen = new Set<string>();
  const dedupedMappings: InsertSerialMapping[] = [];
  
  for (const mapping of mappings) {
    const key = `${mapping.serialNumber}|${mapping.sku}|${mapping.brand}|${mapping.dateScanned?.toISOString() || 'null'}`;
    if (!seen.has(key)) {
      seen.add(key);
      dedupedMappings.push(mapping);
    }
  }
  
  if (dedupedMappings.length < mappings.length) {
    console.log(`Removed ${mappings.length - dedupedMappings.length} duplicate entries from CSV`);
  }

  if (lineErrors.length > 0) {
    console.warn(`Skipped ${lineErrors.length} malformed line(s) during CSV parsing`);
  }

  return { mappings: dedupedMappings, lineErrors };
}

/**
 * Import serial mappings from FTP server
 */
export async function importFromFtp(
  config: FtpConfig,
  remotePath: string
): Promise<ImportResult> {
  const client = new ftp.Client();
  client.ftp.verbose = false;
  
  const result: ImportResult = {
    success: false,
    recordsProcessed: 0,
    recordsImported: 0,
    errors: [],
    timestamp: new Date(),
  };

  try {
    // Connect to FTP server
    await client.access({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      secure: config.secure || false,
    });

    console.log(`Connected to FTP server: ${config.host}`);

    // Download file to buffer
    const { Writable } = await import('stream');
    const chunks: Buffer[] = [];
    
    const writeStream = new Writable({
      write(chunk, encoding, callback) {
        chunks.push(chunk);
        callback();
      },
    });

    await client.downloadTo(writeStream, remotePath);
    
    const content = Buffer.concat(chunks).toString('utf-8');
    console.log(`Downloaded file: ${remotePath} (${content.length} bytes)`);

    // Parse CSV content
    const { mappings, lineErrors } = parseCsvContent(content);
    result.recordsProcessed = mappings.length;
    if (lineErrors.length > 0) {
      result.warnings = lineErrors;
      result.skippedLines = lineErrors.length;
    }

    if (mappings.length === 0) {
      result.success = false;
      result.errors.push(
        lineErrors.length > 0
          ? `No valid rows parsed; ${lineErrors.length} line(s) failed validation. First error: ${lineErrors[0]}`
          : 'No data rows found in file (file is empty or contains only a header).'
      );
    } else {
      const insertedCount = await storage.createSerialMappingsBulk(mappings);
      result.recordsImported = insertedCount;
      result.success = true;
    }

    console.log(`Imported ${result.recordsImported} serial mappings${lineErrors.length > 0 ? ` (skipped ${lineErrors.length} malformed line(s))` : ''}`);

  } catch (error) {
    result.success = false;
    const errorMessage = error instanceof Error ? error.message : String(error);
    result.errors.push(errorMessage);
    console.error('FTP import error:', errorMessage);
  } finally {
    client.close();
  }

  return result;
}

/**
 * Import serial mappings from string content (for testing or manual uploads)
 */
export async function importFromCsvString(csvContent: string): Promise<ImportResult> {
  const result: ImportResult = {
    success: false,
    recordsProcessed: 0,
    recordsImported: 0,
    errors: [],
    timestamp: new Date(),
  };

  try {
    const { mappings, lineErrors } = parseCsvContent(csvContent);
    result.recordsProcessed = mappings.length;
    if (lineErrors.length > 0) {
      result.warnings = lineErrors;
      result.skippedLines = lineErrors.length;
    }

    if (mappings.length === 0) {
      result.success = false;
      result.errors.push(
        lineErrors.length > 0
          ? `No valid rows parsed; ${lineErrors.length} line(s) failed validation. First error: ${lineErrors[0]}`
          : 'No data rows found in CSV (content is empty or contains only a header).'
      );
    } else {
      const insertedCount = await storage.createSerialMappingsBulk(mappings);
      result.recordsImported = insertedCount;
      result.success = true;
    }

    console.log(`Imported ${result.recordsImported} serial mappings from CSV string${lineErrors.length > 0 ? ` (skipped ${lineErrors.length} malformed line(s))` : ''}`);
  } catch (error) {
    result.success = false;
    const errorMessage = error instanceof Error ? error.message : String(error);
    result.errors.push(errorMessage);
    console.error('CSV import error:', errorMessage);
  }

  return result;
}

/**
 * Get FTP configuration from environment secrets
 * Required secrets: FTP_HOST, FTP_USER, FTP_PASSWORD
 * Optional: FTP_PORT (default: 21), FTP_SECURE (default: false)
 */
export function getFtpConfigFromEnv(): FtpConfig | null {
  const host = process.env.FTP_HOST;
  const user = process.env.FTP_USER;
  const password = process.env.FTP_PASSWORD;
  
  if (!host || !user || !password) {
    console.error('Missing required FTP secrets: FTP_HOST, FTP_USER, FTP_PASSWORD');
    return null;
  }
  
  return {
    host,
    user,
    password,
    port: parseInt(process.env.FTP_PORT || '21', 10),
    secure: process.env.FTP_SECURE === 'true',
  };
}

/**
 * Get file path and filenames from environment
 * Required: FTP_PATH, FTP_FILENAMES (comma-separated list)
 */
export function getFtpFilesFromEnv(): { path: string; filenames: string[] } | null {
  const path = process.env.FTP_PATH;
  const filenamesStr = process.env.FTP_FILENAMES;
  
  if (!path) {
    console.error('Missing required FTP secret: FTP_PATH');
    return null;
  }
  
  if (!filenamesStr) {
    console.error('Missing required FTP secret: FTP_FILENAMES');
    return null;
  }
  
  const filenames = filenamesStr.split(',').map(f => f.trim()).filter(f => f.length > 0);
  
  if (filenames.length === 0) {
    console.error('FTP_FILENAMES is empty or invalid');
    return null;
  }
  
  return { path, filenames };
}

/**
 * Import multiple CSV files from FTP server using environment secrets
 * Reads configuration from: FTP_HOST, FTP_USER, FTP_PASSWORD, FTP_PATH, FTP_FILENAMES
 */
export async function importMultipleFilesFromFtp(
  trigger: 'manual' | 'scheduled' = 'manual'
): Promise<MultiFileImportResult> {
  const startedAt = Date.now();
  const result: MultiFileImportResult = {
    success: false,
    totalRecordsProcessed: 0,
    totalRecordsImported: 0,
    fileResults: [],
    errors: [],
    timestamp: new Date(),
  };

  // Create an initial webhook log entry so the run shows up even if it crashes
  let logId: number | null = null;
  try {
    const initial = await storage.createWebhookLog({
      source: 'ftp',
      status: 'importing',
      payloadType: trigger,
    });
    logId = initial.id;
  } catch (err) {
    console.error('Failed to create FTP webhook log entry:', err);
  }
  
  // Get FTP configuration from environment
  const config = getFtpConfigFromEnv();
  if (!config) {
    result.errors.push('FTP configuration missing. Please set FTP_HOST, FTP_USER, and FTP_PASSWORD secrets.');
    await finalizeFtpLog(logId, result, startedAt, null);
    return result;
  }
  
  // Get file paths from environment
  const files = getFtpFilesFromEnv();
  if (!files) {
    result.errors.push('FTP file configuration missing. Please set FTP_PATH and FTP_FILENAMES secrets.');
    await finalizeFtpLog(logId, result, startedAt, null);
    return result;
  }
  
  const client = new ftp.Client();
  client.ftp.verbose = false;
  
  try {
    // Connect to FTP server
    await client.access({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      secure: config.secure || false,
    });
    
    console.log(`Connected to FTP server: ${config.host}`);
    
    // Process each file
    for (const filename of files.filenames) {
      const remotePath = files.path.endsWith('/') 
        ? `${files.path}${filename}` 
        : `${files.path}/${filename}`;
      
      const fileResult: ImportResult = {
        success: false,
        recordsProcessed: 0,
        recordsImported: 0,
        errors: [],
        timestamp: new Date(),
      };
      
      try {
        console.log(`Processing file: ${remotePath}`);
        
        // Download file to buffer
        const { Writable } = await import('stream');
        const chunks: Buffer[] = [];
        
        const writeStream = new Writable({
          write(chunk, encoding, callback) {
            chunks.push(chunk);
            callback();
          },
        });
        
        await client.downloadTo(writeStream, remotePath);
        
        const content = Buffer.concat(chunks).toString('utf-8');
        console.log(`Downloaded file: ${remotePath} (${content.length} bytes)`);
        
        // Parse and import
        const { mappings, lineErrors } = parseCsvContent(content);
        fileResult.recordsProcessed = mappings.length;
        if (lineErrors.length > 0) {
          fileResult.warnings = lineErrors;
          fileResult.skippedLines = lineErrors.length;
        }
        
        // If we parsed zero valid rows, treat the file as failed so a structurally
        // broken or empty export does not silently appear as a success.
        if (mappings.length === 0) {
          fileResult.success = false;
          fileResult.errors.push(
            lineErrors.length > 0
              ? `No valid rows parsed; ${lineErrors.length} line(s) failed validation. First error: ${lineErrors[0]}`
              : 'No data rows found in file (file is empty or contains only a header).'
          );
        } else {
          const insertedCount = await storage.createSerialMappingsBulk(mappings);
          fileResult.recordsImported = insertedCount;
          fileResult.success = true;
        }

        console.log(`Imported ${fileResult.recordsImported} records from ${filename}${lineErrors.length > 0 ? ` (skipped ${lineErrors.length} malformed line(s))` : ''}`);
        
      } catch (error) {
        fileResult.success = false;
        const errorMessage = error instanceof Error ? error.message : String(error);
        fileResult.errors.push(errorMessage);
        console.error(`Error processing ${filename}:`, errorMessage);
      }
      
      result.fileResults.push({ filename, result: fileResult });
      result.totalRecordsProcessed += fileResult.recordsProcessed;
      result.totalRecordsImported += fileResult.recordsImported;
    }
    
    // Overall success if at least one file was imported successfully
    result.success = result.fileResults.some(fr => fr.result.success);
    
  } catch (error) {
    result.success = false;
    const errorMessage = error instanceof Error ? error.message : String(error);
    result.errors.push(`FTP connection error: ${errorMessage}`);
    console.error('FTP connection error:', errorMessage);
  } finally {
    client.close();
  }
  
  await finalizeFtpLog(logId, result, startedAt, files);
  return result;
}

/**
 * Update the FTP webhook log entry with final results
 */
async function finalizeFtpLog(
  logId: number | null,
  result: MultiFileImportResult,
  startedAt: number,
  files: { path: string; filenames: string[] } | null,
): Promise<void> {
  if (logId === null) return;

  const successfulFiles = result.fileResults.filter(fr => fr.result.success).length;
  const failedFiles = result.fileResults.filter(fr => !fr.result.success).length;
  const totalFiles = result.fileResults.length;

  let status: string;
  if (totalFiles === 0) {
    status = 'failed';
  } else if (failedFiles === 0) {
    status = 'succeeded';
  } else if (successfulFiles === 0) {
    status = 'failed';
  } else {
    status = 'partial';
  }

  const allErrors = [
    ...result.errors,
    ...result.fileResults
      .filter(fr => !fr.result.success)
      .map(fr => `${fr.filename}: ${fr.result.errors.join('; ')}`),
  ];

  // Surface skipped/malformed line warnings even when the file succeeded
  const warningSummaries = result.fileResults
    .filter(fr => fr.result.skippedLines && fr.result.skippedLines > 0)
    .map(fr => {
      const sample = (fr.result.warnings || []).slice(0, 3).join('; ');
      return `${fr.filename}: skipped ${fr.result.skippedLines} malformed line(s)${sample ? ` — ${sample}` : ''}`;
    });
  if (warningSummaries.length > 0) {
    allErrors.push(...warningSummaries);
  }

  const filenameSummary = files
    ? files.filenames.join(', ').slice(0, 255)
    : null;
  const downloadUrl = files ? `${files.path}` : null;

  try {
    await storage.updateWebhookLog(logId, {
      status,
      brand: filenameSummary,
      downloadUrl,
      productsCount: result.totalRecordsImported,
      localizedProductsCount: result.totalRecordsProcessed,
      assetsCount: successfulFiles,
      documentsCount: failedFiles,
      errorMessage: allErrors.length > 0 ? allErrors.join('\n').slice(0, 5000) : null,
      durationMs: Date.now() - startedAt,
    });
  } catch (err) {
    console.error('Failed to finalize FTP webhook log entry:', err);
  }
}
