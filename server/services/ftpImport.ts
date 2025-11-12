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
  timestamp: Date;
}

/**
 * Parse date string in various formats to UTC timestamp
 * Supports: YYYY/MM/DD, YYYY-MM-DD, MM/DD/YYYY
 */
function parseDate(dateStr: string): Date | null {
  if (!dateStr || !dateStr.trim()) return null;
  
  const trimmed = dateStr.trim();
  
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
  
  // Try standard Date parsing as fallback
  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) {
    return parsed;
  }
  
  return null;
}

/**
 * Parse CSV line into serial mapping
 * Expected format with header: Brand,SKU,Serial Number,Date Scanned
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
  
  // If we have headers, use them to map columns
  if (headers) {
    const brandIdx = headers.findIndex(h => h.toLowerCase().includes('brand'));
    const skuIdx = headers.findIndex(h => h.toLowerCase().includes('sku'));
    const serialIdx = headers.findIndex(h => h.toLowerCase().includes('serial'));
    const dateIdx = headers.findIndex(h => h.toLowerCase().includes('date'));
    
    if (brandIdx === -1 || skuIdx === -1 || serialIdx === -1) {
      throw new Error(`Line ${lineNumber}: Missing required columns (Brand, SKU, Serial Number)`);
    }
    
    const brand = parts[brandIdx];
    const sku = parts[skuIdx];
    const serialNumber = parts[serialIdx];
    const dateScannedStr = dateIdx !== -1 ? parts[dateIdx] : null;
    
    if (!brand || !sku || !serialNumber) {
      throw new Error(`Line ${lineNumber}: Missing required field values`);
    }
    
    if (!dateScannedStr || !dateScannedStr.trim()) {
      throw new Error(`Line ${lineNumber}: Date Scanned is required but missing or empty`);
    }
    
    const dateScanned = parseDate(dateScannedStr);
    if (!dateScanned) {
      throw new Error(`Line ${lineNumber}: Invalid date format in Date Scanned: "${dateScannedStr}". Expected: YYYY/MM/DD, YYYY-MM-DD, or MM/DD/YYYY`);
    }
    
    return {
      brand,
      sku,
      serialNumber,
      dateScanned,
    };
  }
  
  // Legacy format without Date Scanned is no longer supported
  throw new Error(`Line ${lineNumber}: CSV must include headers with Date Scanned column. Legacy format (serial_number,sku,brand) is no longer supported.`);
}

/**
 * Parse CSV content into serial mappings
 * Supports both header-based and legacy formats
 */
function parseCsvContent(content: string): InsertSerialMapping[] {
  const lines = content.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  const mappings: InsertSerialMapping[] = [];
  const errors: string[] = [];
  
  if (lines.length === 0) {
    return mappings;
  }
  
  // Check if first line is a header (contains "Brand", "SKU", "Serial")
  const firstLine = lines[0];
  const isHeaderRow = /brand|sku|serial/i.test(firstLine);
  
  let headers: string[] | null = null;
  let startIndex = 0;
  
  if (isHeaderRow) {
    headers = firstLine.split(',').map(h => h.trim());
    startIndex = 1; // Skip header row
  }

  for (let i = startIndex; i < lines.length; i++) {
    try {
      const mapping = parseCsvLine(lines[i], i + 1, headers);
      if (mapping) {
        mappings.push(mapping);
      }
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }

  if (errors.length > 0) {
    throw new Error(`CSV parsing errors:\n${errors.join('\n')}`);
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

  return dedupedMappings;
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
    const mappings = parseCsvContent(content);
    result.recordsProcessed = mappings.length;

    // Import into database
    const insertedCount = await storage.createSerialMappingsBulk(mappings);
    result.recordsImported = insertedCount;
    result.success = true;

    console.log(`Successfully imported ${result.recordsImported} serial mappings`);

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
    const mappings = parseCsvContent(csvContent);
    result.recordsProcessed = mappings.length;

    const insertedCount = await storage.createSerialMappingsBulk(mappings);
    result.recordsImported = insertedCount;
    result.success = true;

    console.log(`Successfully imported ${result.recordsImported} serial mappings from CSV string`);
  } catch (error) {
    result.success = false;
    const errorMessage = error instanceof Error ? error.message : String(error);
    result.errors.push(errorMessage);
    console.error('CSV import error:', errorMessage);
  }

  return result;
}
