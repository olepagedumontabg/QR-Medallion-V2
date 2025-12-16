import type { 
  InsertProduct, 
  InsertProductAsset, 
  InsertProductDocument,
  InsertProductLocalized,
  InsertProductDocumentLocalized,
  SupportedLocale,
} from "@shared/schema";
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "@shared/schema";
import { documentFields, assetFields } from "../config/fieldMapping";

/**
 * Applies Cloudinary f_auto transformation to image URLs for optimized format delivery.
 * f_auto automatically selects the best image format (WebP, AVIF, etc.) based on the browser.
 * Only applies to Cloudinary URLs - other URLs are returned unchanged.
 * 
 * @param url - The original image URL
 * @returns The URL with f_auto transformation applied (if Cloudinary URL)
 */
function applyCloudinaryAutoFormat(url: string): string {
  if (!url) return url;
  
  // Check if it's a Cloudinary URL
  // Patterns: res.cloudinary.com or cloudinary URLs with /image/upload/
  const cloudinaryPattern = /^(https?:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload)(\/?)(.*)$/;
  const match = url.match(cloudinaryPattern);
  
  if (match) {
    const baseUrl = match[1];
    const rest = match[3];
    
    // Check if f_auto is already applied to avoid duplication
    if (rest.includes('f_auto')) {
      return url;
    }
    
    // Insert f_auto after /upload/
    // If there are existing transformations (starts with a letter/parameter), add f_auto before them
    // If it's just the file path, add f_auto/ prefix
    if (rest.startsWith('v') && /^v\d+\//.test(rest)) {
      // Has version number like v1234567890/path
      return `${baseUrl}/f_auto/${rest}`;
    } else if (rest.match(/^[a-z]_/)) {
      // Has existing transformations like w_500,h_300/path
      return `${baseUrl}/f_auto,${rest}`;
    } else {
      // Just the path
      return `${baseUrl}/f_auto/${rest}`;
    }
  }
  
  return url;
}

interface SalsifyHeader {
  version: string;
  scope: string[];
}

interface SalsifyAttribute {
  "salsify:id": string;
  "salsify:name": string;
  "salsify:data_type": string;
  [key: string]: any;
}

interface SalsifyDigitalAsset {
  "salsify:id": string;
  "salsify:url": string;
  "salsify:source_url"?: string;
  "salsify:name": string;
  [key: string]: any;
}

interface SalsifyProduct {
  "salsify:id": string;
  "salsify:parent_id"?: string;
  "Product Name"?: string | { [locale: string]: string };
  "Sellable Part Number"?: string;
  [key: string]: any;
}

interface SalsifyExport {
  header?: { version: string; scope: string[] };
  attributes?: SalsifyAttribute[];
  attribute_values?: any[];
  digital_assets?: SalsifyDigitalAsset[];
  products?: SalsifyProduct[];
}

interface ParsedProductData {
  products: InsertProduct[];
  assets: InsertProductAsset[];
  documents: InsertProductDocument[];
}

interface ParsedLocalizedProductData extends ParsedProductData {
  localizedProducts: InsertProductLocalized[];
  localizedDocuments: InsertProductDocumentLocalized[];
}

export class SalsifyParser {
  private digitalAssetMap: Map<string, SalsifyDigitalAsset> = new Map();
  private attributeMetadata: Map<string, SalsifyAttribute> = new Map();
  private locale: SupportedLocale;

  constructor(locale: SupportedLocale = DEFAULT_LOCALE) {
    this.locale = locale;
  }

  parseSalsifyExport(jsonData: any[], brand: string): ParsedProductData {
    const result: ParsedProductData = {
      products: [],
      assets: [],
      documents: [],
    };

    for (const section of jsonData) {
      if (section.header) {
        continue;
      }

      if (section.attributes) {
        this.buildAttributeMetadata(section.attributes);
      }

      if (section.digital_assets) {
        this.buildDigitalAssetMap(section.digital_assets);
      }

      if (section.products) {
        const parsed = this.parseProducts(section.products, brand);
        result.products.push(...parsed.products);
        result.assets.push(...parsed.assets);
        result.documents.push(...parsed.documents);
      }
    }

    return result;
  }

  parseSalsifyExportLocalized(jsonData: any[], brand: string): ParsedLocalizedProductData {
    const result: ParsedLocalizedProductData = {
      products: [],
      assets: [],
      documents: [],
      localizedProducts: [],
      localizedDocuments: [],
    };

    for (const section of jsonData) {
      if (section.header) {
        continue;
      }

      if (section.attributes) {
        this.buildAttributeMetadata(section.attributes);
      }

      if (section.digital_assets) {
        this.buildDigitalAssetMap(section.digital_assets);
      }

      if (section.products) {
        const parsed = this.parseProductsLocalized(section.products, brand);
        result.products.push(...parsed.products);
        result.assets.push(...parsed.assets);
        result.documents.push(...parsed.documents);
        result.localizedProducts.push(...parsed.localizedProducts);
        result.localizedDocuments.push(...parsed.localizedDocuments);
      }
    }

    return result;
  }

  private buildAttributeMetadata(attributes: SalsifyAttribute[]): void {
    for (const attr of attributes) {
      this.attributeMetadata.set(attr["salsify:id"], attr);
    }
  }

  private buildDigitalAssetMap(assets: SalsifyDigitalAsset[]): void {
    for (const asset of assets) {
      this.digitalAssetMap.set(asset["salsify:id"], asset);
    }
  }

  private parseProducts(products: SalsifyProduct[], brandFilter: string): ParsedProductData {
    const result: ParsedProductData = {
      products: [],
      assets: [],
      documents: [],
    };

    const productMap = new Map<string, SalsifyProduct>();
    for (const product of products) {
      productMap.set(product["salsify:id"], product);
    }

    for (const product of products) {
      // Only process products with "Sellable" inheritance level
      const inheritanceLevel = product["salsify:data_inheritance_hierarchy_level_id"];
      if (inheritanceLevel !== "Sellable") {
        console.log(`Skipping non-Sellable product (level: ${inheritanceLevel}): ${product["salsify:id"]}`);
        continue;
      }
      
      const mergedData = this.mergeParentData(product, productMap);
      const sku = this.extractSKU(mergedData);
      
      if (!sku) {
        console.warn(`Product ${product["salsify:id"]} has no SKU, skipping`);
        continue;
      }

      const productBrand = this.extractBrand(mergedData);
      
      if (!productBrand) {
        console.warn(`Product ${product["salsify:id"]} has no Brand, skipping`);
        continue;
      }

      if (brandFilter && brandFilter !== productBrand) {
        console.log(`Skipping product ${product["salsify:id"]} - brand ${productBrand} doesn't match filter ${brandFilter}`);
        continue;
      }

      const productName = this.extractProductName(mergedData);
      const { attributes, assets, documents } = this.extractFieldsAndAssets(
        mergedData,
        sku,
        productBrand
      );

      result.products.push({
        sku,
        salsifyId: product["salsify:id"],
        parentId: product["salsify:parent_id"] || null,
        brand: productBrand,
        productName,
        attributes,
      });

      result.assets.push(...assets);
      result.documents.push(...documents);
    }

    return result;
  }

  private parseProductsLocalized(products: SalsifyProduct[], brandFilter: string): ParsedLocalizedProductData {
    const result: ParsedLocalizedProductData = {
      products: [],
      assets: [],
      documents: [],
      localizedProducts: [],
      localizedDocuments: [],
    };

    const productMap = new Map<string, SalsifyProduct>();
    for (const product of products) {
      productMap.set(product["salsify:id"], product);
    }

    for (const product of products) {
      const inheritanceLevel = product["salsify:data_inheritance_hierarchy_level_id"];
      if (inheritanceLevel !== "Sellable") {
        console.log(`Skipping non-Sellable product (level: ${inheritanceLevel}): ${product["salsify:id"]}`);
        continue;
      }
      
      const mergedData = this.mergeParentData(product, productMap);
      const sku = this.extractSKU(mergedData);
      
      if (!sku) {
        console.warn(`Product ${product["salsify:id"]} has no SKU, skipping`);
        continue;
      }

      const productBrand = this.extractBrand(mergedData);
      
      if (!productBrand) {
        console.warn(`Product ${product["salsify:id"]} has no Brand, skipping`);
        continue;
      }

      if (brandFilter && brandFilter !== productBrand) {
        console.log(`Skipping product ${product["salsify:id"]} - brand ${productBrand} doesn't match filter ${brandFilter}`);
        continue;
      }

      // Extract default locale product name and attributes (for master tables)
      const productName = this.extractProductName(mergedData);
      const { attributes, assets, documents } = this.extractFieldsAndAssets(
        mergedData,
        sku,
        productBrand
      );

      // Add to master product table (uses en-US as default)
      result.products.push({
        sku,
        salsifyId: product["salsify:id"],
        parentId: product["salsify:parent_id"] || null,
        brand: productBrand,
        productName,
        attributes,
      });

      result.assets.push(...assets);
      result.documents.push(...documents);

      // Extract localized product name and attributes for the specified locale
      const localizedProductName = this.extractProductNameForLocale(mergedData, this.locale);
      const localizedAttributes = this.extractAttributesForLocale(mergedData, this.locale);
      
      // Always add entry to products_localized for ALL locales (including en-US)
      // This ensures consistent data retrieval across all locales
      const hasLocalizedData = localizedProductName !== productName || Object.keys(localizedAttributes).length > 0;
      
      result.localizedProducts.push({
        sku,
        brand: productBrand,
        locale: this.locale,
        productName: localizedProductName,
        attributes: hasLocalizedData ? { ...attributes, ...localizedAttributes } : attributes,
      });

      // Extract localized documents
      const localizedDocs = this.extractLocalizedDocuments(mergedData, sku, productBrand, this.locale);
      result.localizedDocuments.push(...localizedDocs);
    }

    return result;
  }

  private mergeParentData(
    product: SalsifyProduct,
    productMap: Map<string, SalsifyProduct>
  ): SalsifyProduct {
    if (!product["salsify:parent_id"]) {
      return product;
    }

    const parent = productMap.get(product["salsify:parent_id"]);
    if (!parent) {
      return product;
    }

    return { ...parent, ...product };
  }

  private extractSKU(product: SalsifyProduct): string | null {
    return product["Sellable Part Number"] || product["salsify:id"] || null;
  }

  private extractBrand(product: SalsifyProduct): string | null {
    return product["Brand"] || null;
  }

  private extractProductName(product: SalsifyProduct): string {
    const nameField = product["Product Name"];
    
    if (typeof nameField === "string") {
      return nameField;
    }
    
    if (typeof nameField === "object" && nameField !== null) {
      return nameField["en-US"] || Object.values(nameField)[0] || "Unknown Product";
    }
    
    return "Unknown Product";
  }

  private extractProductNameForLocale(product: SalsifyProduct, locale: SupportedLocale): string {
    const nameField = product["Product Name"];
    
    if (typeof nameField === "string") {
      return nameField;
    }
    
    if (typeof nameField === "object" && nameField !== null) {
      // Try requested locale first, then fall back to en-US
      return nameField[locale] || nameField["en-US"] || Object.values(nameField)[0] || "Unknown Product";
    }
    
    return "Unknown Product";
  }

  private extractAttributesForLocale(product: SalsifyProduct, locale: SupportedLocale): Record<string, any> {
    const localizedAttributes: Record<string, any> = {};
    
    for (const [key, value] of Object.entries(product)) {
      if (key.startsWith("salsify:") || this.isAssetField(key) || this.isDocumentField(key)) {
        continue;
      }
      
      // Check if value is locale object
      if (typeof value === "object" && value !== null && !Array.isArray(value)) {
        if (value[locale] !== undefined) {
          localizedAttributes[key] = value[locale];
        }
      }
    }
    
    return localizedAttributes;
  }

  private extractLocalizedDocuments(
    product: SalsifyProduct,
    sku: string,
    brand: string,
    locale: SupportedLocale
  ): InsertProductDocumentLocalized[] {
    const localizedDocuments: InsertProductDocumentLocalized[] = [];
    
    for (const [key, value] of Object.entries(product)) {
      if (!this.isDocumentField(key)) {
        continue;
      }
      
      // Check if value has locale-specific documents
      if (typeof value === "object" && value !== null && !Array.isArray(value)) {
        // Try to get locale-specific document references
        const localeValue = value[locale];
        if (localeValue) {
          const docDataArray = this.resolveAssetReferencesRaw(
            Array.isArray(localeValue) ? localeValue : [localeValue]
          );
          
          for (const docData of docDataArray) {
            localizedDocuments.push({
              id: `${sku}-${brand}-${locale}-${key}-${docData.salsifyId || docData.name}`,
              sku,
              brand,
              locale,
              documentType: key,
              documentName: docData.name,
              url: docData.url,
              sourceUrl: docData.sourceUrl || null,
              salsifyId: docData.salsifyId || null,
            });
          }
        }
      }
    }
    
    return localizedDocuments;
  }

  private resolveAssetReferencesRaw(
    assetIds: string[]
  ): Array<{ name: string; url: string; sourceUrl?: string; salsifyId?: string }> {
    const results: Array<{ name: string; url: string; sourceUrl?: string; salsifyId?: string }> = [];

    for (const assetId of assetIds) {
      if (!assetId) continue;
      
      const asset = this.digitalAssetMap.get(assetId);
      if (!asset) {
        console.warn(`Asset ${assetId} not found in digital_assets map`);
        continue;
      }

      // Skip assets without a valid URL - required field
      const url = asset["salsify:url"];
      if (!url) {
        console.warn(`Asset ${assetId} has no URL, skipping`);
        continue;
      }

      results.push({
        name: asset["salsify:name"] || assetId,
        url,
        sourceUrl: asset["salsify:source_url"],
        salsifyId: asset["salsify:id"],
      });
    }

    return results;
  }

  private extractFieldsAndAssets(
    product: SalsifyProduct,
    sku: string,
    brand: string
  ): {
    attributes: Record<string, any>;
    assets: InsertProductAsset[];
    documents: InsertProductDocument[];
  } {
    const attributes: Record<string, any> = {};
    const assets: InsertProductAsset[] = [];
    const documents: InsertProductDocument[] = [];

    for (const [key, value] of Object.entries(product)) {
      if (key.startsWith("salsify:")) {
        continue;
      }

      if (this.isAssetField(key)) {
        const assetData = this.resolveAssetReference(value, key);
        if (assetData) {
          assets.push({
            id: `${sku}-${brand}-${key}`,
            sku,
            brand,
            assetType: key,
            assetName: assetData.name,
            // Apply f_auto for Cloudinary image URLs to optimize format delivery
            url: applyCloudinaryAutoFormat(assetData.url),
            sourceUrl: assetData.sourceUrl || null,
            salsifyId: assetData.salsifyId || null,
          });
        }
      } else if (this.isDocumentField(key)) {
        const docDataArray = this.resolveAssetReferences(value, key);
        for (const docData of docDataArray) {
          documents.push({
            id: `${sku}-${brand}-${key}-${docData.salsifyId || docData.name}`,
            sku,
            brand,
            documentType: key,
            documentName: docData.name,
            url: docData.url,
            sourceUrl: docData.sourceUrl || null,
            salsifyId: docData.salsifyId || null,
          });
        }
      } else {
        const normalizedValue = this.normalizeValue(value);
        if (normalizedValue !== null && normalizedValue !== undefined) {
          attributes[key] = normalizedValue;
        }
      }
    }

    return { attributes, assets, documents };
  }

  private isAssetField(fieldName: string): boolean {
    return assetFields.includes(fieldName);
  }

  private isDocumentField(fieldName: string): boolean {
    return documentFields.includes(fieldName);
  }

  private resolveAssetReferences(
    value: any,
    fieldName: string
  ): Array<{ name: string; url: string; sourceUrl?: string; salsifyId?: string }> {
    if (!value) return [];

    let assetIds: string[] = [];

    if (typeof value === "string") {
      assetIds = [value];
    } else if (Array.isArray(value)) {
      assetIds = value;
    } else if (typeof value === "object" && value["en-US"]) {
      const localized = value["en-US"];
      if (typeof localized === "string") {
        assetIds = [localized];
      } else if (Array.isArray(localized)) {
        assetIds = localized;
      }
    }

    const results: Array<{ name: string; url: string; sourceUrl?: string; salsifyId?: string }> = [];

    for (const assetId of assetIds) {
      if (!assetId) continue;
      
      const asset = this.digitalAssetMap.get(assetId);
      if (!asset) {
        console.warn(`Asset ${assetId} not found in digital_assets map`);
        continue;
      }

      // Skip assets without a valid URL - required field
      const url = asset["salsify:url"];
      if (!url) {
        console.warn(`Asset ${assetId} has no URL, skipping`);
        continue;
      }

      results.push({
        name: asset["salsify:name"] || assetId,
        url,
        sourceUrl: asset["salsify:source_url"],
        salsifyId: asset["salsify:id"],
      });
    }

    return results;
  }

  private resolveAssetReference(
    value: any,
    fieldName: string
  ): { name: string; url: string; sourceUrl?: string; salsifyId?: string } | null {
    const results = this.resolveAssetReferences(value, fieldName);
    return results.length > 0 ? results[0] : null;
  }

  private normalizeValue(value: any): any {
    if (value === null || value === undefined) {
      return null;
    }

    if (typeof value === "object" && value["en-US"] !== undefined) {
      return value["en-US"];
    }

    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return value;
    }

    return value;
  }
}

function convertPayloadToArrayFormat(payload: any): any[] {
  const arrayFormat: any[] = [];
  
  if (payload.header) {
    arrayFormat.push({ header: payload.header });
  }
  
  if (payload.attributes) {
    arrayFormat.push({ attributes: payload.attributes });
  }
  
  if (payload.digital_assets) {
    arrayFormat.push({ digital_assets: payload.digital_assets });
  }
  
  if (payload.products) {
    arrayFormat.push({ products: payload.products });
  }
  
  return arrayFormat;
}

export function parseSalsifyWebhook(payload: any, brand: string): ParsedProductData {
  const parser = new SalsifyParser();
  
  if (Array.isArray(payload)) {
    return parser.parseSalsifyExport(payload, brand);
  }
  
  // Handle object format: {header: {...}, attributes: [...], digital_assets: [...], products: [...]}
  if (typeof payload === 'object' && payload !== null) {
    const arrayFormat = convertPayloadToArrayFormat(payload);
    if (arrayFormat.length > 0) {
      return parser.parseSalsifyExport(arrayFormat, brand);
    }
  }
  
  throw new Error("Invalid Salsify payload format. Expected array or object with header, attributes, digital_assets, and products sections.");
}

export function parseSalsifyWebhookLocalized(
  payload: any, 
  brand: string, 
  locale: SupportedLocale
): ParsedLocalizedProductData {
  const parser = new SalsifyParser(locale);
  
  if (Array.isArray(payload)) {
    return parser.parseSalsifyExportLocalized(payload, brand);
  }
  
  // Handle object format
  if (typeof payload === 'object' && payload !== null) {
    const arrayFormat = convertPayloadToArrayFormat(payload);
    if (arrayFormat.length > 0) {
      return parser.parseSalsifyExportLocalized(arrayFormat, brand);
    }
  }
  
  throw new Error("Invalid Salsify payload format. Expected array or object with header, attributes, digital_assets, and products sections.");
}
