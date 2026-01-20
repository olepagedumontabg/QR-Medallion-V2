import { 
  type SerialMapping,
  type InsertSerialMapping,
  type ApiCache,
  type InsertApiCache,
  type Product,
  type InsertProduct,
  type ProductAsset,
  type InsertProductAsset,
  type ProductDocument,
  type InsertProductDocument,
  type ProductLocalized,
  type InsertProductLocalized,
  type ProductDocumentLocalized,
  type InsertProductDocumentLocalized,
  type WebhookLog,
  type InsertWebhookLog,
  type AnalyticsEvent,
  type InsertAnalyticsEvent,
  type PartsList,
  type Part,
  type PartsDiagramPage,
  serialMappings,
  apiCache,
  products,
  productAssets,
  productDocuments,
  productsLocalized,
  productDocumentsLocalized,
  webhookLogs,
  analyticsEvents,
  partsLists,
  parts,
  partsDiagramPages,
  LOCALE_FALLBACK_CHAIN,
  DEFAULT_LOCALE,
  type SupportedLocale,
} from "@shared/schema";
import { db } from "./db";
import { eq, lt, sql, desc, and, or, inArray } from "drizzle-orm";

export interface IStorage {
  // Serial mapping operations
  getSerialMapping(serialNumber: string): Promise<SerialMapping | undefined>;
  createSerialMapping(mapping: InsertSerialMapping): Promise<SerialMapping>;
  createSerialMappingsBulk(mappings: InsertSerialMapping[]): Promise<number>;
  
  // API cache operations
  getCachedProduct(sku: string, brand: string, locale?: SupportedLocale): Promise<ApiCache | undefined>;
  setCachedProduct(cache: InsertApiCache): Promise<ApiCache>;
  clearExpiredCache(): Promise<void>;
  
  // Product operations
  upsertProducts(products: InsertProduct[]): Promise<void>;
  upsertProductAssets(assets: InsertProductAsset[]): Promise<void>;
  upsertProductDocuments(documents: InsertProductDocument[]): Promise<void>;
  importProductData(data: {
    products: InsertProduct[];
    assets: InsertProductAsset[];
    documents: InsertProductDocument[];
  }): Promise<void>;
  getProductWithAssets(sku: string, brand: string): Promise<{
    product: Product | undefined;
    assets: ProductAsset[];
    documents: ProductDocument[];
  }>;
  
  // Localized product operations
  upsertLocalizedProducts(products: InsertProductLocalized[]): Promise<void>;
  upsertLocalizedDocuments(documents: InsertProductDocumentLocalized[]): Promise<void>;
  getProductWithAssetsLocalized(sku: string, brand: string, locale: SupportedLocale): Promise<{
    product: Product | undefined;
    localizedProduct: ProductLocalized | undefined;
    assets: ProductAsset[];
    documents: ProductDocument[];
    localizedDocuments: ProductDocumentLocalized[];
  }>;
  getAvailableLocales(sku: string, brand: string): Promise<SupportedLocale[]>;
  importLocalizedProductData(data: {
    products: InsertProduct[];
    localizedProducts: InsertProductLocalized[];
    assets: InsertProductAsset[];
    documents: InsertProductDocument[];
    localizedDocuments: InsertProductDocumentLocalized[];
  }): Promise<void>;
  
  // Webhook log operations
  createWebhookLog(log: InsertWebhookLog): Promise<WebhookLog>;
  updateWebhookLog(id: number, updates: Partial<InsertWebhookLog>): Promise<WebhookLog | undefined>;
  listWebhookLogs(limit?: number): Promise<WebhookLog[]>;
  
  // Analytics operations
  trackEvent(event: InsertAnalyticsEvent): Promise<AnalyticsEvent>;
  getAnalyticsSummary(days?: number): Promise<{
    totalLookups: number;
    totalDownloads: number;
    totalWarrantyClicks: number;
    lookupsByBrand: Record<string, number>;
    downloadsByType: Record<string, number>;
    dailyStats: Array<{ date: string; lookups: number; downloads: number; warrantyClicks: number }>;
  }>;
  
  // Parts list operations
  getPartsListBySku(sku: string): Promise<PartsList | undefined>;
  getPartsByPartsListId(partsListId: number): Promise<Part[]>;
  getDiagramPagesByPartsListId(partsListId: number): Promise<PartsDiagramPage[]>;
}

export class MemStorage implements IStorage {
  private serialMappings: Map<string, SerialMapping>;
  private apiCache: Map<string, ApiCache>; // Key: `${sku}|${brand}`
  private productsMap: Map<string, Product>; // Key: `${sku}|${brand}`
  private assetsMap: Map<string, ProductAsset>; // Key: asset.id
  private documentsMap: Map<string, ProductDocument>; // Key: doc.id
  private nextSerialMappingId: number;

  constructor() {
    this.serialMappings = new Map();
    this.apiCache = new Map();
    this.productsMap = new Map();
    this.assetsMap = new Map();
    this.documentsMap = new Map();
    this.nextSerialMappingId = 1;
  }

  async getSerialMapping(serialNumber: string): Promise<SerialMapping | undefined> {
    return this.serialMappings.get(serialNumber);
  }

  async createSerialMapping(mapping: InsertSerialMapping): Promise<SerialMapping> {
    const serialMapping: SerialMapping = {
      id: this.nextSerialMappingId++,
      ...mapping,
      dateScanned: mapping.dateScanned || new Date(),
      createdAt: new Date(),
    };
    this.serialMappings.set(mapping.serialNumber, serialMapping);
    return serialMapping;
  }

  async createSerialMappingsBulk(mappings: InsertSerialMapping[]): Promise<number> {
    let insertedCount = 0;
    for (const mapping of mappings) {
      await this.createSerialMapping(mapping);
      insertedCount++;
    }
    return insertedCount;
  }

  async getCachedProduct(sku: string, brand: string, locale: SupportedLocale = DEFAULT_LOCALE): Promise<ApiCache | undefined> {
    const key = `${sku}|${brand}|${locale}`;
    const cached = this.apiCache.get(key);
    if (!cached) return undefined;
    
    // Check if expired
    if (new Date() > cached.expiresAt) {
      this.apiCache.delete(key);
      return undefined;
    }
    
    return cached;
  }

  async setCachedProduct(cache: InsertApiCache): Promise<ApiCache> {
    const key = `${cache.sku}|${cache.brand}|${cache.locale || DEFAULT_LOCALE}`;
    const apiCacheEntry: ApiCache = {
      ...cache,
      locale: cache.locale || DEFAULT_LOCALE,
      cachedAt: new Date(),
    };
    this.apiCache.set(key, apiCacheEntry);
    return apiCacheEntry;
  }

  async clearExpiredCache(): Promise<void> {
    const now = new Date();
    const entries = Array.from(this.apiCache.entries());
    for (const [key, cache] of entries) {
      if (now > cache.expiresAt) {
        this.apiCache.delete(key);
      }
    }
  }

  async upsertProducts(productList: InsertProduct[]): Promise<void> {
    for (const product of productList) {
      const key = `${product.sku}|${product.brand}`;
      const fullProduct: Product = {
        ...product,
        salsifyId: product.salsifyId ?? null,
        parentId: product.parentId ?? null,
        createdAt: this.productsMap.get(key)?.createdAt || new Date(),
        updatedAt: new Date(),
      };
      this.productsMap.set(key, fullProduct);
    }
  }

  async upsertProductAssets(assetList: InsertProductAsset[]): Promise<void> {
    const skuBrandPairs = Array.from(new Set(assetList.map((a) => `${a.sku}|${a.brand}`)));
    
    // Delete existing assets for each (sku, brand) pair
    for (const pair of skuBrandPairs) {
      const [sku, brand] = pair.split('|');
      const existingKeys = Array.from(this.assetsMap.entries())
        .filter(([_, asset]) => asset.sku === sku && asset.brand === brand)
        .map(([key, _]) => key);
      for (const key of existingKeys) {
        this.assetsMap.delete(key);
      }
    }

    for (const asset of assetList) {
      const fullAsset: ProductAsset = {
        ...asset,
        salsifyId: asset.salsifyId ?? null,
        sourceUrl: asset.sourceUrl ?? null,
        createdAt: new Date(),
      };
      this.assetsMap.set(asset.id, fullAsset);
    }
  }

  async upsertProductDocuments(docList: InsertProductDocument[]): Promise<void> {
    const skuBrandPairs = Array.from(new Set(docList.map((d) => `${d.sku}|${d.brand}`)));
    
    // Delete existing documents for each (sku, brand) pair
    for (const pair of skuBrandPairs) {
      const [sku, brand] = pair.split('|');
      const existingKeys = Array.from(this.documentsMap.entries())
        .filter(([_, doc]) => doc.sku === sku && doc.brand === brand)
        .map(([key, _]) => key);
      for (const key of existingKeys) {
        this.documentsMap.delete(key);
      }
    }

    for (const doc of docList) {
      const fullDoc: ProductDocument = {
        ...doc,
        salsifyId: doc.salsifyId ?? null,
        sourceUrl: doc.sourceUrl ?? null,
        createdAt: new Date(),
      };
      this.documentsMap.set(doc.id, fullDoc);
    }
  }

  async importProductData(data: {
    products: InsertProduct[];
    assets: InsertProductAsset[];
    documents: InsertProductDocument[];
  }): Promise<void> {
    await this.upsertProducts(data.products);
    await this.upsertProductAssets(data.assets);
    await this.upsertProductDocuments(data.documents);
  }

  async getProductWithAssets(sku: string, brand: string): Promise<{
    product: Product | undefined;
    assets: ProductAsset[];
    documents: ProductDocument[];
  }> {
    const key = `${sku}|${brand}`;
    const product = this.productsMap.get(key);
    
    const assets = Array.from(this.assetsMap.values()).filter(
      (asset) => asset.sku === sku && asset.brand === brand
    );
    
    const documents = Array.from(this.documentsMap.values()).filter(
      (doc) => doc.sku === sku && doc.brand === brand
    );

    return {
      product,
      assets,
      documents,
    };
  }

  // MemStorage stubs for localized operations (not fully implemented - use DbStorage for production)
  async upsertLocalizedProducts(_products: InsertProductLocalized[]): Promise<void> {
    console.warn('MemStorage: upsertLocalizedProducts not implemented');
  }

  async upsertLocalizedDocuments(_documents: InsertProductDocumentLocalized[]): Promise<void> {
    console.warn('MemStorage: upsertLocalizedDocuments not implemented');
  }

  async getProductWithAssetsLocalized(sku: string, brand: string, _locale: SupportedLocale): Promise<{
    product: Product | undefined;
    localizedProduct: ProductLocalized | undefined;
    assets: ProductAsset[];
    documents: ProductDocument[];
    localizedDocuments: ProductDocumentLocalized[];
  }> {
    const result = await this.getProductWithAssets(sku, brand);
    return {
      ...result,
      localizedProduct: undefined,
      localizedDocuments: [],
    };
  }

  async getAvailableLocales(_sku: string, _brand: string): Promise<SupportedLocale[]> {
    return [DEFAULT_LOCALE];
  }

  async importLocalizedProductData(data: {
    products: InsertProduct[];
    localizedProducts: InsertProductLocalized[];
    assets: InsertProductAsset[];
    documents: InsertProductDocument[];
    localizedDocuments: InsertProductDocumentLocalized[];
  }): Promise<void> {
    await this.importProductData({
      products: data.products,
      assets: data.assets,
      documents: data.documents,
    });
    console.warn('MemStorage: Localized data not persisted');
  }

  // MemStorage stubs for webhook log operations (not implemented - use DbStorage for production)
  async createWebhookLog(_log: InsertWebhookLog): Promise<WebhookLog> {
    console.warn('MemStorage: createWebhookLog not implemented');
    return {
      id: 1,
      receivedAt: new Date(),
      status: _log.status,
      locale: _log.locale ?? null,
      brand: _log.brand ?? null,
      downloadUrl: _log.downloadUrl ?? null,
      payloadType: _log.payloadType ?? null,
      sourceIp: _log.sourceIp ?? null,
      productsCount: _log.productsCount ?? null,
      localizedProductsCount: _log.localizedProductsCount ?? null,
      assetsCount: _log.assetsCount ?? null,
      documentsCount: _log.documentsCount ?? null,
      errorMessage: _log.errorMessage ?? null,
      durationMs: _log.durationMs ?? null,
      updatedAt: new Date(),
    };
  }

  async updateWebhookLog(_id: number, _updates: Partial<InsertWebhookLog>): Promise<WebhookLog | undefined> {
    console.warn('MemStorage: updateWebhookLog not implemented');
    return undefined;
  }

  async listWebhookLogs(_limit?: number): Promise<WebhookLog[]> {
    console.warn('MemStorage: listWebhookLogs not implemented');
    return [];
  }

  async trackEvent(_event: InsertAnalyticsEvent): Promise<AnalyticsEvent> {
    console.warn('MemStorage: trackEvent not implemented');
    return {
      id: 1,
      eventType: _event.eventType,
      serialNumber: _event.serialNumber ?? null,
      sku: _event.sku ?? null,
      brand: _event.brand ?? null,
      locale: _event.locale ?? null,
      documentType: _event.documentType ?? null,
      documentName: _event.documentName ?? null,
      userAgent: _event.userAgent ?? null,
      createdAt: new Date(),
    };
  }

  async getAnalyticsSummary(_days?: number): Promise<{
    totalLookups: number;
    totalDownloads: number;
    totalWarrantyClicks: number;
    lookupsByBrand: Record<string, number>;
    downloadsByType: Record<string, number>;
    dailyStats: Array<{ date: string; lookups: number; downloads: number; warrantyClicks: number }>;
  }> {
    console.warn('MemStorage: getAnalyticsSummary not implemented');
    return {
      totalLookups: 0,
      totalDownloads: 0,
      totalWarrantyClicks: 0,
      lookupsByBrand: {},
      downloadsByType: {},
      dailyStats: [],
    };
  }

  async getPartsListBySku(_sku: string): Promise<PartsList | undefined> {
    console.warn('MemStorage: getPartsListBySku not implemented');
    return undefined;
  }

  async getPartsByPartsListId(_partsListId: number): Promise<Part[]> {
    console.warn('MemStorage: getPartsByPartsListId not implemented');
    return [];
  }

  async getDiagramPagesByPartsListId(_partsListId: number): Promise<PartsDiagramPage[]> {
    console.warn('MemStorage: getDiagramPagesByPartsListId not implemented');
    return [];
  }
}

class DbStorage implements IStorage {
  async getSerialMapping(serialNumber: string): Promise<SerialMapping | undefined> {
    const [result] = await db
      .select()
      .from(serialMappings)
      .where(eq(serialMappings.serialNumber, serialNumber))
      .orderBy(
        sql`${serialMappings.dateScanned} DESC NULLS LAST`,
        desc(serialMappings.createdAt)
      )
      .limit(1);
    return result;
  }

  async createSerialMapping(mapping: InsertSerialMapping): Promise<SerialMapping> {
    const [result] = await db
      .insert(serialMappings)
      .values(mapping)
      .returning();
    return result;
  }

  async createSerialMappingsBulk(mappings: InsertSerialMapping[]): Promise<number> {
    if (mappings.length === 0) return 0;
    
    const result = await db
      .insert(serialMappings)
      .values(mappings)
      .onConflictDoNothing()
      .returning({ id: serialMappings.id });
    
    return result.length;
  }

  async getCachedProduct(sku: string, brand: string, locale: SupportedLocale = DEFAULT_LOCALE): Promise<ApiCache | undefined> {
    const [result] = await db
      .select()
      .from(apiCache)
      .where(and(
        eq(apiCache.sku, sku), 
        eq(apiCache.brand, brand),
        eq(apiCache.locale, locale)
      ))
      .limit(1);
    
    if (!result) return undefined;
    
    if (new Date() > result.expiresAt) {
      await db.delete(apiCache).where(and(
        eq(apiCache.sku, sku), 
        eq(apiCache.brand, brand),
        eq(apiCache.locale, locale)
      ));
      return undefined;
    }
    
    return result;
  }

  async setCachedProduct(cache: InsertApiCache): Promise<ApiCache> {
    const cacheWithLocale = {
      ...cache,
      locale: cache.locale || DEFAULT_LOCALE,
    };
    const [result] = await db
      .insert(apiCache)
      .values(cacheWithLocale)
      .onConflictDoUpdate({
        target: [apiCache.sku, apiCache.brand, apiCache.locale],
        set: {
          productData: cache.productData,
          cachedAt: new Date(),
          expiresAt: cache.expiresAt,
        },
      })
      .returning();
    return result;
  }

  async clearExpiredCache(): Promise<void> {
    await db.delete(apiCache).where(lt(apiCache.expiresAt, new Date()));
  }

  async upsertProducts(productList: InsertProduct[]): Promise<void> {
    if (productList.length === 0) return;

    await db.transaction(async (tx) => {
      for (const product of productList) {
        await tx
          .insert(products)
          .values({
            ...product,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [products.sku, products.brand],
            set: {
              salsifyId: sql`excluded.salsify_id`,
              parentId: sql`excluded.parent_id`,
              productName: sql`excluded.product_name`,
              attributes: sql`excluded.attributes`,
              updatedAt: new Date(),
            },
          });
      }
    });
  }

  async upsertProductAssets(assetList: InsertProductAsset[]): Promise<void> {
    if (assetList.length === 0) return;

    await db.transaction(async (tx) => {
      const skuBrandPairs = Array.from(new Set(assetList.map((a) => `${a.sku}|${a.brand}`)));
      
      for (const pair of skuBrandPairs) {
        const [sku, brand] = pair.split('|');
        await tx.delete(productAssets).where(and(eq(productAssets.sku, sku), eq(productAssets.brand, brand)));
      }

      await tx.insert(productAssets).values(assetList);
    });
  }

  async upsertProductDocuments(docList: InsertProductDocument[]): Promise<void> {
    if (docList.length === 0) return;

    await db.transaction(async (tx) => {
      const skuBrandPairs = Array.from(new Set(docList.map((d) => `${d.sku}|${d.brand}`)));
      
      for (const pair of skuBrandPairs) {
        const [sku, brand] = pair.split('|');
        await tx.delete(productDocuments).where(and(eq(productDocuments.sku, sku), eq(productDocuments.brand, brand)));
      }

      await tx.insert(productDocuments).values(docList);
    });
  }

  async importProductData(data: {
    products: InsertProduct[];
    assets: InsertProductAsset[];
    documents: InsertProductDocument[];
  }): Promise<void> {
    await db.transaction(async (tx) => {
      if (data.products.length > 0) {
        for (const product of data.products) {
          await tx
            .insert(products)
            .values({
              ...product,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: [products.sku, products.brand],
              set: {
                salsifyId: sql`excluded.salsify_id`,
                parentId: sql`excluded.parent_id`,
                productName: sql`excluded.product_name`,
                attributes: sql`excluded.attributes`,
                updatedAt: new Date(),
              },
            });
        }
      }

      if (data.assets.length > 0) {
        const skuBrandPairs = Array.from(new Set(data.assets.map((a) => `${a.sku}|${a.brand}`)));
        for (const pair of skuBrandPairs) {
          const [sku, brand] = pair.split('|');
          await tx.delete(productAssets).where(and(eq(productAssets.sku, sku), eq(productAssets.brand, brand)));
        }
        await tx.insert(productAssets).values(data.assets);
      }

      if (data.documents.length > 0) {
        const skuBrandPairs = Array.from(new Set(data.documents.map((d) => `${d.sku}|${d.brand}`)));
        for (const pair of skuBrandPairs) {
          const [sku, brand] = pair.split('|');
          await tx.delete(productDocuments).where(and(eq(productDocuments.sku, sku), eq(productDocuments.brand, brand)));
        }
        await tx.insert(productDocuments).values(data.documents);
      }
    });
  }

  async getProductWithAssets(sku: string, brand: string): Promise<{
    product: Product | undefined;
    assets: ProductAsset[];
    documents: ProductDocument[];
  }> {
    return await db.transaction(async (tx) => {
      const [product] = await tx
        .select()
        .from(products)
        .where(and(eq(products.sku, sku), eq(products.brand, brand)))
        .limit(1);

      const assets = await tx
        .select()
        .from(productAssets)
        .where(and(eq(productAssets.sku, sku), eq(productAssets.brand, brand)));

      const documents = await tx
        .select()
        .from(productDocuments)
        .where(and(eq(productDocuments.sku, sku), eq(productDocuments.brand, brand)));

      return {
        product,
        assets: assets || [],
        documents: documents || [],
      };
    });
  }

  // Localized product operations
  async upsertLocalizedProducts(productList: InsertProductLocalized[]): Promise<void> {
    if (productList.length === 0) return;

    await db.transaction(async (tx) => {
      for (const product of productList) {
        await tx
          .insert(productsLocalized)
          .values({
            ...product,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [productsLocalized.sku, productsLocalized.brand, productsLocalized.locale],
            set: {
              productName: sql`excluded.product_name`,
              attributes: sql`excluded.attributes`,
              updatedAt: new Date(),
            },
          });
      }
    });
  }

  async upsertLocalizedDocuments(docList: InsertProductDocumentLocalized[]): Promise<void> {
    if (docList.length === 0) return;

    await db.transaction(async (tx) => {
      // Group by sku, brand, locale
      const groupKeys = Array.from(new Set(docList.map((d) => `${d.sku}|${d.brand}|${d.locale}`)));
      
      for (const groupKey of groupKeys) {
        const [sku, brand, locale] = groupKey.split('|');
        await tx.delete(productDocumentsLocalized).where(
          and(
            eq(productDocumentsLocalized.sku, sku),
            eq(productDocumentsLocalized.brand, brand),
            eq(productDocumentsLocalized.locale, locale)
          )
        );
      }

      await tx.insert(productDocumentsLocalized).values(docList);
    });
  }

  async getProductWithAssetsLocalized(sku: string, brand: string, locale: SupportedLocale): Promise<{
    product: Product | undefined;
    localizedProduct: ProductLocalized | undefined;
    assets: ProductAsset[];
    documents: ProductDocument[];
    localizedDocuments: ProductDocumentLocalized[];
  }> {
    return await db.transaction(async (tx) => {
      // Get base product
      const [product] = await tx
        .select()
        .from(products)
        .where(and(eq(products.sku, sku), eq(products.brand, brand)))
        .limit(1);

      // Get localized product with fallback chain
      const localesToTry = [locale, ...LOCALE_FALLBACK_CHAIN[locale]];
      let localizedProduct: ProductLocalized | undefined;
      
      for (const tryLocale of localesToTry) {
        const [result] = await tx
          .select()
          .from(productsLocalized)
          .where(
            and(
              eq(productsLocalized.sku, sku),
              eq(productsLocalized.brand, brand),
              eq(productsLocalized.locale, tryLocale)
            )
          )
          .limit(1);
        
        if (result) {
          localizedProduct = result;
          break;
        }
      }

      // Get assets (not localized)
      const assets = await tx
        .select()
        .from(productAssets)
        .where(and(eq(productAssets.sku, sku), eq(productAssets.brand, brand)));

      // Get base documents
      const documents = await tx
        .select()
        .from(productDocuments)
        .where(and(eq(productDocuments.sku, sku), eq(productDocuments.brand, brand)));

      // Get localized documents with fallback chain
      let localizedDocuments: ProductDocumentLocalized[] = [];
      
      for (const tryLocale of localesToTry) {
        const results = await tx
          .select()
          .from(productDocumentsLocalized)
          .where(
            and(
              eq(productDocumentsLocalized.sku, sku),
              eq(productDocumentsLocalized.brand, brand),
              eq(productDocumentsLocalized.locale, tryLocale)
            )
          );
        
        if (results.length > 0) {
          localizedDocuments = results;
          break;
        }
      }

      return {
        product,
        localizedProduct,
        assets: assets || [],
        documents: documents || [],
        localizedDocuments,
      };
    });
  }

  async getAvailableLocales(sku: string, brand: string): Promise<SupportedLocale[]> {
    // Get all localized product entries, excluding placeholder/unknown products
    const results = await db
      .select({ locale: productsLocalized.locale, productName: productsLocalized.productName })
      .from(productsLocalized)
      .where(
        and(
          eq(productsLocalized.sku, sku),
          eq(productsLocalized.brand, brand)
        )
      );
    
    // Filter out placeholder entries (products with "Unknown Product" name indicate no real translation)
    const validLocales = results
      .filter(r => r.productName && r.productName !== 'Unknown Product')
      .map(r => r.locale as SupportedLocale);
    
    if (validLocales.length === 0) {
      return [DEFAULT_LOCALE];
    }
    
    return validLocales;
  }

  async importLocalizedProductData(data: {
    products: InsertProduct[];
    localizedProducts: InsertProductLocalized[];
    assets: InsertProductAsset[];
    documents: InsertProductDocument[];
    localizedDocuments: InsertProductDocumentLocalized[];
  }): Promise<void> {
    await db.transaction(async (tx) => {
      // Upsert base products
      if (data.products.length > 0) {
        for (const product of data.products) {
          await tx
            .insert(products)
            .values({
              ...product,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: [products.sku, products.brand],
              set: {
                salsifyId: sql`excluded.salsify_id`,
                parentId: sql`excluded.parent_id`,
                productName: sql`excluded.product_name`,
                attributes: sql`excluded.attributes`,
                updatedAt: new Date(),
              },
            });
        }
      }

      // Upsert localized products
      if (data.localizedProducts.length > 0) {
        for (const product of data.localizedProducts) {
          await tx
            .insert(productsLocalized)
            .values({
              ...product,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: [productsLocalized.sku, productsLocalized.brand, productsLocalized.locale],
              set: {
                productName: sql`excluded.product_name`,
                attributes: sql`excluded.attributes`,
                updatedAt: new Date(),
              },
            });
        }
      }

      // Upsert assets
      if (data.assets.length > 0) {
        const skuBrandPairs = Array.from(new Set(data.assets.map((a) => `${a.sku}|${a.brand}`)));
        for (const pair of skuBrandPairs) {
          const [sku, brand] = pair.split('|');
          await tx.delete(productAssets).where(and(eq(productAssets.sku, sku), eq(productAssets.brand, brand)));
        }
        await tx.insert(productAssets).values(data.assets);
      }

      // Upsert base documents
      if (data.documents.length > 0) {
        const skuBrandPairs = Array.from(new Set(data.documents.map((d) => `${d.sku}|${d.brand}`)));
        for (const pair of skuBrandPairs) {
          const [sku, brand] = pair.split('|');
          await tx.delete(productDocuments).where(and(eq(productDocuments.sku, sku), eq(productDocuments.brand, brand)));
        }
        await tx.insert(productDocuments).values(data.documents);
      }

      // Upsert localized documents
      if (data.localizedDocuments.length > 0) {
        const groupKeys = Array.from(new Set(data.localizedDocuments.map((d) => `${d.sku}|${d.brand}|${d.locale}`)));
        for (const groupKey of groupKeys) {
          const [sku, brand, locale] = groupKey.split('|');
          await tx.delete(productDocumentsLocalized).where(
            and(
              eq(productDocumentsLocalized.sku, sku),
              eq(productDocumentsLocalized.brand, brand),
              eq(productDocumentsLocalized.locale, locale)
            )
          );
        }
        await tx.insert(productDocumentsLocalized).values(data.localizedDocuments);
      }
    });
  }

  // Webhook log operations
  async createWebhookLog(log: InsertWebhookLog): Promise<WebhookLog> {
    const [result] = await db
      .insert(webhookLogs)
      .values(log)
      .returning();
    return result;
  }

  async updateWebhookLog(id: number, updates: Partial<InsertWebhookLog>): Promise<WebhookLog | undefined> {
    const [result] = await db
      .update(webhookLogs)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(webhookLogs.id, id))
      .returning();
    return result;
  }

  async listWebhookLogs(limit: number = 50): Promise<WebhookLog[]> {
    return await db
      .select()
      .from(webhookLogs)
      .orderBy(desc(webhookLogs.receivedAt))
      .limit(limit);
  }

  // Analytics operations
  async trackEvent(event: InsertAnalyticsEvent): Promise<AnalyticsEvent> {
    const [result] = await db
      .insert(analyticsEvents)
      .values(event)
      .returning();
    return result;
  }

  async getAnalyticsSummary(days: number = 30): Promise<{
    totalLookups: number;
    totalDownloads: number;
    totalWarrantyClicks: number;
    lookupsByBrand: Record<string, number>;
    downloadsByType: Record<string, number>;
    dailyStats: Array<{ date: string; lookups: number; downloads: number; warrantyClicks: number }>;
  }> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Get all events within the time period
    const events = await db
      .select()
      .from(analyticsEvents)
      .where(sql`${analyticsEvents.createdAt} >= ${startDate}`);

    // Calculate totals
    let totalLookups = 0;
    let totalDownloads = 0;
    let totalWarrantyClicks = 0;
    const lookupsByBrand: Record<string, number> = {};
    const downloadsByType: Record<string, number> = {};
    const dailyMap: Record<string, { lookups: number; downloads: number; warrantyClicks: number }> = {};

    for (const event of events) {
      const dateKey = event.createdAt.toISOString().split('T')[0];
      
      if (!dailyMap[dateKey]) {
        dailyMap[dateKey] = { lookups: 0, downloads: 0, warrantyClicks: 0 };
      }

      switch (event.eventType) {
        case 'product_lookup':
          totalLookups++;
          dailyMap[dateKey].lookups++;
          if (event.brand) {
            lookupsByBrand[event.brand] = (lookupsByBrand[event.brand] || 0) + 1;
          }
          break;
        case 'document_download':
          totalDownloads++;
          dailyMap[dateKey].downloads++;
          if (event.documentType) {
            downloadsByType[event.documentType] = (downloadsByType[event.documentType] || 0) + 1;
          }
          break;
        case 'warranty_click':
          totalWarrantyClicks++;
          dailyMap[dateKey].warrantyClicks++;
          break;
      }
    }

    // Convert daily map to sorted array
    const dailyStats = Object.entries(dailyMap)
      .map(([date, stats]) => ({ date, ...stats }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalLookups,
      totalDownloads,
      totalWarrantyClicks,
      lookupsByBrand,
      downloadsByType,
      dailyStats,
    };
  }

  async getPartsListBySku(sku: string): Promise<PartsList | undefined> {
    const result = await db
      .select()
      .from(partsLists)
      .where(eq(partsLists.sku, sku))
      .limit(1);
    return result[0];
  }

  async getPartsByPartsListId(partsListId: number): Promise<Part[]> {
    return await db
      .select()
      .from(parts)
      .where(eq(parts.partsListId, partsListId))
      .orderBy(parts.partNumber);
  }

  async getDiagramPagesByPartsListId(partsListId: number): Promise<PartsDiagramPage[]> {
    return await db
      .select()
      .from(partsDiagramPages)
      .where(eq(partsDiagramPages.partsListId, partsListId))
      .orderBy(partsDiagramPages.pageNumber);
  }
}

export const storage = new DbStorage();
