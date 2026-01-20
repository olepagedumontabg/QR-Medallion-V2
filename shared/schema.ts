import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, jsonb, serial, unique, primaryKey, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Supported locales for the application
export const SUPPORTED_LOCALES = ['en-US', 'en-CA', 'fr-CA'] as const;
export type SupportedLocale = typeof SUPPORTED_LOCALES[number];
export const DEFAULT_LOCALE: SupportedLocale = 'en-US';

// Locale fallback chain: fr-CA -> en-CA -> en-US
export const LOCALE_FALLBACK_CHAIN: Record<SupportedLocale, SupportedLocale[]> = {
  'en-US': [],
  'en-CA': ['en-US'],
  'fr-CA': ['en-CA', 'en-US'],
};

// Zod schema for locale validation
export const localeSchema = z.enum(SUPPORTED_LOCALES);

export const serialMappings = pgTable("serial_mappings", {
  id: serial("id").primaryKey(),
  serialNumber: varchar("serial_number", { length: 255 }).notNull(),
  sku: varchar("sku", { length: 255 }).notNull(),
  brand: varchar("brand", { length: 255 }).notNull(),
  dateScanned: timestamp("date_scanned", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  unique("unique_serial_mapping").on(table.serialNumber, table.sku, table.brand, table.dateScanned),
]);

export const apiCache = pgTable("api_cache", {
  sku: varchar("sku", { length: 255 }).notNull(),
  brand: varchar("brand", { length: 255 }).notNull(),
  locale: varchar("locale", { length: 10 }).notNull().default('en-US'),
  productData: jsonb("product_data").notNull(),
  cachedAt: timestamp("cached_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
}, (table) => [
  primaryKey({ columns: [table.sku, table.brand, table.locale] }),
]);

export const products = pgTable("products", {
  sku: varchar("sku", { length: 255 }).notNull(),
  salsifyId: varchar("salsify_id", { length: 255 }),
  parentId: varchar("parent_id", { length: 255 }),
  brand: varchar("brand", { length: 255 }).notNull(),
  productName: text("product_name").notNull(),
  attributes: jsonb("attributes").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.sku, table.brand] }),
]);

export const productAssets = pgTable("product_assets", {
  id: varchar("id", { length: 255 }).primaryKey(),
  sku: varchar("sku", { length: 255 }).notNull(),
  brand: varchar("brand", { length: 255 }).notNull(),
  assetType: varchar("asset_type", { length: 100 }).notNull(),
  assetName: text("asset_name").notNull(),
  url: text("url").notNull(),
  sourceUrl: text("source_url"),
  salsifyId: varchar("salsify_id", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const productDocuments = pgTable("product_documents", {
  id: varchar("id", { length: 255 }).primaryKey(),
  sku: varchar("sku", { length: 255 }).notNull(),
  brand: varchar("brand", { length: 255 }).notNull(),
  documentType: varchar("document_type", { length: 100 }).notNull(),
  documentName: text("document_name").notNull(),
  url: text("url").notNull(),
  sourceUrl: text("source_url"),
  salsifyId: varchar("salsify_id", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Localized product data - stores translations for product names and attributes
export const productsLocalized = pgTable("products_localized", {
  sku: varchar("sku", { length: 255 }).notNull(),
  brand: varchar("brand", { length: 255 }).notNull(),
  locale: varchar("locale", { length: 10 }).notNull(),
  productName: text("product_name").notNull(),
  attributes: jsonb("attributes").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.sku, table.brand, table.locale] }),
]);

// Localized document data - stores translations for document names and URLs
export const productDocumentsLocalized = pgTable("product_documents_localized", {
  id: varchar("id", { length: 255 }).primaryKey(),
  sku: varchar("sku", { length: 255 }).notNull(),
  brand: varchar("brand", { length: 255 }).notNull(),
  locale: varchar("locale", { length: 10 }).notNull(),
  documentType: varchar("document_type", { length: 100 }).notNull(),
  documentName: text("document_name").notNull(),
  url: text("url").notNull(),
  sourceUrl: text("source_url"),
  salsifyId: varchar("salsify_id", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Analytics events for tracking app usage
export const analyticsEvents = pgTable("analytics_events", {
  id: serial("id").primaryKey(),
  eventType: varchar("event_type", { length: 50 }).notNull(), // product_lookup, document_download, warranty_click
  serialNumber: varchar("serial_number", { length: 255 }),
  sku: varchar("sku", { length: 255 }),
  brand: varchar("brand", { length: 255 }),
  locale: varchar("locale", { length: 10 }),
  documentType: varchar("document_type", { length: 100 }), // For document downloads
  documentName: text("document_name"), // For document downloads
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Parts lists - links a parts list to a product SKU
export const partsLists = pgTable("parts_lists", {
  id: serial("id").primaryKey(),
  sku: varchar("sku", { length: 255 }).notNull(),
  brand: varchar("brand", { length: 255 }).notNull(),
  name: text("name").notNull(), // e.g., "Louvart Parts List"
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  unique("unique_parts_list_per_product").on(table.sku, table.brand),
]);

// Parts diagram pages - images of the exploded diagram for a parts list
export const partsDiagramPages = pgTable("parts_diagram_pages", {
  id: serial("id").primaryKey(),
  partsListId: integer("parts_list_id").notNull(),
  pageNumber: integer("page_number").notNull(),
  imageUrl: text("image_url").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Individual parts within a parts list
export const parts = pgTable("parts", {
  id: serial("id").primaryKey(),
  partsListId: integer("parts_list_id").notNull(),
  partNumber: integer("part_number").notNull(), // The numbered reference (1-23)
  nameEn: text("name_en").notNull(),
  nameFr: text("name_fr"),
  nameEs: text("name_es"),
  defaultQuantity: integer("default_quantity").notNull().default(1),
  isOptional: integer("is_optional").notNull().default(0), // 1 = optional (sold separately)
  imageUrl: text("image_url"), // Individual part image
  diagramPage: integer("diagram_page"), // Which page this part appears on
  hotspotX: integer("hotspot_x"), // X coordinate for clickable hotspot (percentage)
  hotspotY: integer("hotspot_y"), // Y coordinate for clickable hotspot (percentage)
  hotspotWidth: integer("hotspot_width"), // Width of hotspot area (percentage)
  hotspotHeight: integer("hotspot_height"), // Height of hotspot area (percentage)
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Webhook logs for tracking Salsify import status
export const webhookLogs = pgTable("webhook_logs", {
  id: serial("id").primaryKey(),
  receivedAt: timestamp("received_at").defaultNow().notNull(),
  status: varchar("status", { length: 50 }).notNull(), // received, downloading, parsing, importing, succeeded, failed
  locale: varchar("locale", { length: 10 }),
  brand: varchar("brand", { length: 255 }),
  downloadUrl: text("download_url"),
  payloadType: varchar("payload_type", { length: 50 }), // notification, direct
  sourceIp: varchar("source_ip", { length: 100 }),
  productsCount: integer("products_count"),
  localizedProductsCount: integer("localized_products_count"),
  assetsCount: integer("assets_count"),
  documentsCount: integer("documents_count"),
  errorMessage: text("error_message"),
  durationMs: integer("duration_ms"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertSerialMappingSchema = createInsertSchema(serialMappings).omit({
  id: true,
  createdAt: true,
});

export const insertApiCacheSchema = createInsertSchema(apiCache).omit({
  cachedAt: true,
});

export const insertProductSchema = createInsertSchema(products).omit({
  createdAt: true,
  updatedAt: true,
});

export const insertProductAssetSchema = createInsertSchema(productAssets).omit({
  createdAt: true,
});

export const insertProductDocumentSchema = createInsertSchema(productDocuments).omit({
  createdAt: true,
});

export const insertProductLocalizedSchema = createInsertSchema(productsLocalized).omit({
  createdAt: true,
  updatedAt: true,
});

export const insertProductDocumentLocalizedSchema = createInsertSchema(productDocumentsLocalized).omit({
  createdAt: true,
});

export const insertWebhookLogSchema = createInsertSchema(webhookLogs).omit({
  id: true,
  receivedAt: true,
  updatedAt: true,
});

export const insertAnalyticsEventSchema = createInsertSchema(analyticsEvents).omit({
  id: true,
  createdAt: true,
});

export const insertPartsListSchema = createInsertSchema(partsLists).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPartsDiagramPageSchema = createInsertSchema(partsDiagramPages).omit({
  id: true,
  createdAt: true,
});

export const insertPartSchema = createInsertSchema(parts).omit({
  id: true,
  createdAt: true,
});

export type SerialMapping = typeof serialMappings.$inferSelect;
export type InsertSerialMapping = z.infer<typeof insertSerialMappingSchema>;
export type ApiCache = typeof apiCache.$inferSelect;
export type InsertApiCache = z.infer<typeof insertApiCacheSchema>;
export type Product = typeof products.$inferSelect;
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type ProductAsset = typeof productAssets.$inferSelect;
export type InsertProductAsset = z.infer<typeof insertProductAssetSchema>;
export type ProductDocument = typeof productDocuments.$inferSelect;
export type InsertProductDocument = z.infer<typeof insertProductDocumentSchema>;
export type ProductLocalized = typeof productsLocalized.$inferSelect;
export type InsertProductLocalized = z.infer<typeof insertProductLocalizedSchema>;
export type ProductDocumentLocalized = typeof productDocumentsLocalized.$inferSelect;
export type InsertProductDocumentLocalized = z.infer<typeof insertProductDocumentLocalizedSchema>;
export type WebhookLog = typeof webhookLogs.$inferSelect;
export type InsertWebhookLog = z.infer<typeof insertWebhookLogSchema>;
export type AnalyticsEvent = typeof analyticsEvents.$inferSelect;
export type InsertAnalyticsEvent = z.infer<typeof insertAnalyticsEventSchema>;
export type PartsList = typeof partsLists.$inferSelect;
export type InsertPartsList = z.infer<typeof insertPartsListSchema>;
export type PartsDiagramPage = typeof partsDiagramPages.$inferSelect;
export type InsertPartsDiagramPage = z.infer<typeof insertPartsDiagramPageSchema>;
export type Part = typeof parts.$inferSelect;
export type InsertPart = z.infer<typeof insertPartSchema>;
