import cron from 'node-cron';
import { importMultipleFilesFromFtp } from './ftpImport';

/**
 * Schedule FTP import to run daily at 11:45 PM EST
 * Uses America/New_York timezone for automatic EST/EDT handling
 */
export function startScheduledTasks(): void {
  console.log('Starting scheduled tasks...');
  
  // Schedule FTP import daily at 11:45 PM EST
  // Cron format: minute hour day-of-month month day-of-week
  cron.schedule('45 23 * * *', async () => {
    console.log('='.repeat(60));
    console.log(`[${new Date().toISOString()}] Running scheduled FTP import (11:45 PM EST)...`);
    console.log('='.repeat(60));
    
    try {
      const result = await importMultipleFilesFromFtp('scheduled');
      
      if (result.success) {
        console.log(`[Scheduled Import] SUCCESS: Imported ${result.totalRecordsImported} records from ${result.fileResults.filter(f => f.result.success).length} file(s)`);
      } else {
        console.log(`[Scheduled Import] FAILED: ${result.errors.join(', ')}`);
        result.fileResults.forEach(fr => {
          if (!fr.result.success) {
            console.log(`  - ${fr.filename}: ${fr.result.errors.join(', ')}`);
          }
        });
      }
      
      // Log summary for each file
      result.fileResults.forEach(fr => {
        const status = fr.result.success ? 'SUCCESS' : 'FAILED';
        console.log(`  [${status}] ${fr.filename}: ${fr.result.recordsImported}/${fr.result.recordsProcessed} records imported`);
      });
      
    } catch (error) {
      console.error('[Scheduled Import] ERROR:', error instanceof Error ? error.message : error);
    }
    
    console.log('='.repeat(60));
  }, {
    timezone: 'America/New_York' // Use EST/EDT timezone directly
  });
  
  console.log('Scheduled FTP import: Daily at 11:45 PM EST (America/New_York timezone)');
}
