import { 
  type SerialMapping,
  type InsertSerialMapping,
  type ApiCache,
  type InsertApiCache,
  serialMappings,
  apiCache,
} from "@shared/schema";
import { db } from "./db";
import { eq, lt, sql } from "drizzle-orm";

export interface IStorage {
  // Serial mapping operations
  getSerialMapping(serialNumber: string): Promise<SerialMapping | undefined>;
  createSerialMapping(mapping: InsertSerialMapping): Promise<SerialMapping>;
  createSerialMappingsBulk(mappings: InsertSerialMapping[]): Promise<void>;
  
  // API cache operations
  getCachedProduct(sku: string): Promise<ApiCache | undefined>;
  setCachedProduct(cache: InsertApiCache): Promise<ApiCache>;
  clearExpiredCache(): Promise<void>;
}

export class MemStorage implements IStorage {
  private serialMappings: Map<string, SerialMapping>;
  private apiCache: Map<string, ApiCache>;

  constructor() {
    this.serialMappings = new Map();
    this.apiCache = new Map();
  }

  async getSerialMapping(serialNumber: string): Promise<SerialMapping | undefined> {
    return this.serialMappings.get(serialNumber);
  }

  async createSerialMapping(mapping: InsertSerialMapping): Promise<SerialMapping> {
    const serialMapping: SerialMapping = {
      ...mapping,
      createdAt: new Date(),
    };
    this.serialMappings.set(mapping.serialNumber, serialMapping);
    return serialMapping;
  }

  async createSerialMappingsBulk(mappings: InsertSerialMapping[]): Promise<void> {
    for (const mapping of mappings) {
      await this.createSerialMapping(mapping);
    }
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
}

class DbStorage implements IStorage {
  async getSerialMapping(serialNumber: string): Promise<SerialMapping | undefined> {
    const [result] = await db
      .select()
      .from(serialMappings)
      .where(eq(serialMappings.serialNumber, serialNumber))
      .limit(1);
    return result;
  }

  async createSerialMapping(mapping: InsertSerialMapping): Promise<SerialMapping> {
    const [result] = await db
      .insert(serialMappings)
      .values(mapping)
      .onConflictDoUpdate({
        target: serialMappings.serialNumber,
        set: {
          sku: mapping.sku,
          brand: mapping.brand,
        },
      })
      .returning();
    return result;
  }

  async createSerialMappingsBulk(mappings: InsertSerialMapping[]): Promise<void> {
    if (mappings.length === 0) return;
    
    await db
      .insert(serialMappings)
      .values(mappings)
      .onConflictDoUpdate({
        target: serialMappings.serialNumber,
        set: {
          sku: sql`excluded.sku`,
          brand: sql`excluded.brand`,
        },
      });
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
}

export const storage = new DbStorage();
