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
  serialMappings,
  apiCache,
  products,
  productAssets,
  productDocuments,
} from "@shared/schema";
import { db } from "./db";
import { eq, lt, sql, desc, and } from "drizzle-orm";

export interface IStorage {
  // Serial mapping operations
  getSerialMapping(serialNumber: string): Promise<SerialMapping | undefined>;
  createSerialMapping(mapping: InsertSerialMapping): Promise<SerialMapping>;
  createSerialMappingsBulk(mappings: InsertSerialMapping[]): Promise<number>;
  
  // API cache operations
  getCachedProduct(sku: string, brand: string): Promise<ApiCache | undefined>;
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

  async getCachedProduct(sku: string, brand: string): Promise<ApiCache | undefined> {
    const key = `${sku}|${brand}`;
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
    const key = `${cache.sku}|${cache.brand}`;
    const apiCache: ApiCache = {
      ...cache,
      cachedAt: new Date(),
    };
    this.apiCache.set(key, apiCache);
    return apiCache;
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

  async getCachedProduct(sku: string, brand: string): Promise<ApiCache | undefined> {
    const [result] = await db
      .select()
      .from(apiCache)
      .where(and(eq(apiCache.sku, sku), eq(apiCache.brand, brand)))
      .limit(1);
    
    if (!result) return undefined;
    
    if (new Date() > result.expiresAt) {
      await db.delete(apiCache).where(and(eq(apiCache.sku, sku), eq(apiCache.brand, brand)));
      return undefined;
    }
    
    return result;
  }

  async setCachedProduct(cache: InsertApiCache): Promise<ApiCache> {
    const [result] = await db
      .insert(apiCache)
      .values(cache)
      .onConflictDoUpdate({
        target: [apiCache.sku, apiCache.brand],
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
}

export const storage = new DbStorage();
