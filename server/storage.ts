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
import { eq, lt, sql, desc } from "drizzle-orm";

export interface IStorage {
  // Serial mapping operations
  getSerialMapping(serialNumber: string): Promise<SerialMapping | undefined>;
  createSerialMapping(mapping: InsertSerialMapping): Promise<SerialMapping>;
  createSerialMappingsBulk(mappings: InsertSerialMapping[]): Promise<number>;
  
  // API cache operations
  getCachedProduct(sku: string): Promise<ApiCache | undefined>;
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
  getProductWithAssets(sku: string): Promise<{
    product: Product | undefined;
    assets: ProductAsset[];
    documents: ProductDocument[];
  }>;
}

export class MemStorage implements IStorage {
  private serialMappings: Map<string, SerialMapping>;
  private apiCache: Map<string, ApiCache>;
  private productsMap: Map<string, Product>;
  private assetsMap: Map<string, ProductAsset>;
  private documentsMap: Map<string, ProductDocument>;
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

  async getCachedProduct(sku: string): Promise<ApiCache | undefined> {
    const cached = this.apiCache.get(sku);
    if (!cached) return undefined;
    
    // Check if expired
    if (new Date() > cached.expiresAt) {
      this.apiCache.delete(sku);
      return undefined;
    }
    
    return cached;
  }

  async setCachedProduct(cache: InsertApiCache): Promise<ApiCache> {
    const apiCache: ApiCache = {
      ...cache,
      cachedAt: new Date(),
    };
    this.apiCache.set(cache.sku, apiCache);
    return apiCache;
  }

  async clearExpiredCache(): Promise<void> {
    const now = new Date();
    const entries = Array.from(this.apiCache.entries());
    for (const [sku, cache] of entries) {
      if (now > cache.expiresAt) {
        this.apiCache.delete(sku);
      }
    }
  }

  async upsertProducts(productList: InsertProduct[]): Promise<void> {
    for (const product of productList) {
      const fullProduct: Product = {
        ...product,
        salsifyId: product.salsifyId ?? null,
        parentId: product.parentId ?? null,
        createdAt: this.productsMap.get(product.sku)?.createdAt || new Date(),
        updatedAt: new Date(),
      };
      this.productsMap.set(product.sku, fullProduct);
    }
  }

  async upsertProductAssets(assetList: InsertProductAsset[]): Promise<void> {
    const skus = Array.from(new Set(assetList.map((a) => a.sku)));
    
    for (const sku of skus) {
      const existingKeys = Array.from(this.assetsMap.keys()).filter(
        (key) => key.startsWith(`${sku}-`)
      );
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
    const skus = Array.from(new Set(docList.map((d) => d.sku)));
    
    for (const sku of skus) {
      const existingKeys = Array.from(this.documentsMap.keys()).filter(
        (key) => key.startsWith(`${sku}-`)
      );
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

  async getProductWithAssets(sku: string): Promise<{
    product: Product | undefined;
    assets: ProductAsset[];
    documents: ProductDocument[];
  }> {
    const product = this.productsMap.get(sku);
    
    const assets = Array.from(this.assetsMap.values()).filter(
      (asset) => asset.sku === sku
    );
    
    const documents = Array.from(this.documentsMap.values()).filter(
      (doc) => doc.sku === sku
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

  async getCachedProduct(sku: string): Promise<ApiCache | undefined> {
    const [result] = await db
      .select()
      .from(apiCache)
      .where(eq(apiCache.sku, sku))
      .limit(1);
    
    if (!result) return undefined;
    
    if (new Date() > result.expiresAt) {
      await db.delete(apiCache).where(eq(apiCache.sku, sku));
      return undefined;
    }
    
    return result;
  }

  async setCachedProduct(cache: InsertApiCache): Promise<ApiCache> {
    const [result] = await db
      .insert(apiCache)
      .values(cache)
      .onConflictDoUpdate({
        target: apiCache.sku,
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
            target: products.sku,
            set: {
              salsifyId: sql`excluded.salsify_id`,
              parentId: sql`excluded.parent_id`,
              brand: sql`excluded.brand`,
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
      const skus = Array.from(new Set(assetList.map((a) => a.sku)));
      
      for (const sku of skus) {
        await tx.delete(productAssets).where(eq(productAssets.sku, sku));
      }

      await tx.insert(productAssets).values(assetList);
    });
  }

  async upsertProductDocuments(docList: InsertProductDocument[]): Promise<void> {
    if (docList.length === 0) return;

    await db.transaction(async (tx) => {
      const skus = Array.from(new Set(docList.map((d) => d.sku)));
      
      for (const sku of skus) {
        await tx.delete(productDocuments).where(eq(productDocuments.sku, sku));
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
              target: products.sku,
              set: {
                salsifyId: sql`excluded.salsify_id`,
                parentId: sql`excluded.parent_id`,
                brand: sql`excluded.brand`,
                productName: sql`excluded.product_name`,
                attributes: sql`excluded.attributes`,
                updatedAt: new Date(),
              },
            });
        }
      }

      if (data.assets.length > 0) {
        const skus = Array.from(new Set(data.assets.map((a) => a.sku)));
        for (const sku of skus) {
          await tx.delete(productAssets).where(eq(productAssets.sku, sku));
        }
        await tx.insert(productAssets).values(data.assets);
      }

      if (data.documents.length > 0) {
        const skus = Array.from(new Set(data.documents.map((d) => d.sku)));
        for (const sku of skus) {
          await tx.delete(productDocuments).where(eq(productDocuments.sku, sku));
        }
        await tx.insert(productDocuments).values(data.documents);
      }
    });
  }

  async getProductWithAssets(sku: string): Promise<{
    product: Product | undefined;
    assets: ProductAsset[];
    documents: ProductDocument[];
  }> {
    return await db.transaction(async (tx) => {
      const [product] = await tx
        .select()
        .from(products)
        .where(eq(products.sku, sku))
        .limit(1);

      const assets = await tx
        .select()
        .from(productAssets)
        .where(eq(productAssets.sku, sku));

      const documents = await tx
        .select()
        .from(productDocuments)
        .where(eq(productDocuments.sku, sku));

      return {
        product,
        assets: assets || [],
        documents: documents || [],
      };
    });
  }
}

export const storage = new DbStorage();
