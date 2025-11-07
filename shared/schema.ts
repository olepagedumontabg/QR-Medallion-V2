import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const serialMappings = pgTable("serial_mappings", {
  serialNumber: varchar("serial_number", { length: 255 }).primaryKey(),
  sku: varchar("sku", { length: 255 }).notNull(),
  brand: varchar("brand", { length: 255 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const apiCache = pgTable("api_cache", {
  sku: varchar("sku", { length: 255 }).primaryKey(),
  productData: jsonb("product_data").notNull(),
  cachedAt: timestamp("cached_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
});

export const insertSerialMappingSchema = createInsertSchema(serialMappings).omit({
  createdAt: true,
});

export const insertApiCacheSchema = createInsertSchema(apiCache).omit({
  cachedAt: true,
});

export type SerialMapping = typeof serialMappings.$inferSelect;
export type InsertSerialMapping = z.infer<typeof insertSerialMappingSchema>;
export type ApiCache = typeof apiCache.$inferSelect;
export type InsertApiCache = z.infer<typeof insertApiCacheSchema>;
