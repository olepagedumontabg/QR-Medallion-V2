import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { lookupProductBySerial } from "./services/productApi";
import { importFromFtp, importFromCsvString, type FtpConfig } from "./services/ftpImport";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Serial lookup endpoint
  app.get("/api/products/:serialNumber", async (req, res) => {
    try {
      const { serialNumber } = req.params;
      
      if (!serialNumber || serialNumber.trim() === '') {
        return res.status(400).json({ error: "Serial number is required" });
      }

      const product = await lookupProductBySerial(serialNumber.trim());
      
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

      const data = bodySchema.parse(req.body);
      const mapping = await storage.createSerialMapping(data);
      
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

  const httpServer = createServer(app);

  return httpServer;
}
