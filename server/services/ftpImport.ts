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
 * Parse CSV line into serial mapping
 * Expected format: serial_number,sku,brand
 */
function parseCsvLine(line: string, lineNumber: number): InsertSerialMapping | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) {
    return null; // Skip empty lines and comments
  }

  const parts = trimmed.split(',').map(p => p.trim());
  
  if (parts.length < 3) {
    throw new Error(`Line ${lineNumber}: Invalid format. Expected: serial_number,sku,brand`);
  }

  const [serialNumber, sku, brand] = parts;

  if (!serialNumber || !sku || !brand) {
    throw new Error(`Line ${lineNumber}: Missing required fields`);
  }

  return {
    serialNumber,
    sku,
    brand,
  };
}

/**
 * Parse CSV content into serial mappings
 */
function parseCsvContent(content: string): InsertSerialMapping[] {
  const lines = content.split('\n');
  const mappings: InsertSerialMapping[] = [];
  const errors: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    try {
      const mapping = parseCsvLine(lines[i], i + 1);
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

  return mappings;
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
    await storage.createSerialMappingsBulk(mappings);
    result.recordsImported = mappings.length;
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

    await storage.createSerialMappingsBulk(mappings);
    result.recordsImported = mappings.length;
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
