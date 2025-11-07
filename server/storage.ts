import { 
  type SerialMapping,
  type InsertSerialMapping,
  type ApiCache,
  type InsertApiCache,
} from "@shared/schema";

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

export const storage = new MemStorage();
