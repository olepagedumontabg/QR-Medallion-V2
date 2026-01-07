import { storage } from "../storage";
import { getBrandInfo, type BrandInfo } from "../config/brands";
import { fieldMapping, assetFields, documentFields } from "../config/fieldMapping";
import { DEFAULT_LOCALE, type SupportedLocale } from "@shared/schema";

/**
 * Check if an image URL is valid (not a temporary/expired Salsify URL)
 * Salsify URLs like images.salsify.com are temporary and expire
 * Valid URLs should be from Cloudinary (res.cloudinary.com)
 */
function isValidImageUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  
  // Reject Salsify temporary URLs - they expire
  if (url.includes('images.salsify.com') || url.includes('salsify.com/image/')) {
    return false;
  }
  
  // Accept Cloudinary URLs
  if (url.includes('res.cloudinary.com')) {
    return true;
  }
  
  // Accept other HTTPS URLs (could be valid external sources)
  if (url.startsWith('https://')) {
    return true;
  }
  
  return false;
}

/**
 * Validate image URLs by checking accessibility via HEAD request
 * Used for runtime validation of URLs that pass basic pattern checks
 */
async function validateImageUrl(url: string): Promise<boolean> {
  if (!isValidImageUrl(url)) return false;
  
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000); // 3 second timeout
    
    const response = await fetch(url, { 
      method: 'HEAD',
      signal: controller.signal
    });
    
    clearTimeout(timeout);
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Filter and validate image URLs, removing invalid/inaccessible ones
 */
async function filterValidImageUrls(urls: string[]): Promise<string[]> {
  // First pass: filter out obviously invalid URLs (pattern-based)
  const potentiallyValidUrls = urls.filter(isValidImageUrl);
  
  // Second pass: validate remaining URLs via HEAD requests (in parallel)
  const validationResults = await Promise.all(
    potentiallyValidUrls.map(async (url) => ({
      url,
      valid: await validateImageUrl(url)
    }))
  );
  
  return validationResults
    .filter(result => result.valid)
    .map(result => result.url);
}

/**
 * Transform a Cloudinary URL to force download with fl_attachment parameter
 * @param url - Original Cloudinary URL
 * @param filename - Filename to use for download
 * @returns Transformed URL with fl_attachment
 */
function addCloudinaryAttachment(url: string, filename: string): string {
  if (!url) return url;
  
  // Skip if already has fl_attachment
  if (url.includes('fl_attachment')) {
    return url;
  }
  
  // Check if this is a Cloudinary URL
  if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) {
    return url;
  }
  
  // Derive filename from URL if not provided
  let downloadFilename = filename;
  if (!downloadFilename) {
    // Extract filename from the URL's last path segment
    const urlPath = url.split('/').pop() || '';
    downloadFilename = urlPath.split('?')[0]; // Remove query params
  }
  
  // Clean the filename for use in fl_attachment parameter
  // Cloudinary expects alphanumeric, hyphens, underscores only
  // Keep the base name (without extension for the parameter, extension will come from the actual file)
  const cleanFilename = downloadFilename
    .replace(/\.[^/.]+$/, '') // Remove file extension (Cloudinary adds it automatically)
    .replace(/\s+/g, '-')     // Replace spaces with hyphens
    .replace(/[^a-zA-Z0-9-_]/g, '-') // Replace special characters with hyphens
    .replace(/-+/g, '-')      // Collapse multiple hyphens
    .replace(/^-|-$/g, '');   // Remove leading/trailing hyphens
  
  // Use a fallback if filename is empty after cleaning
  const finalFilename = cleanFilename || 'document';
  
  // Insert fl_attachment after /upload/
  return url.replace('/upload/', `/upload/fl_attachment:${finalFilename}/`);
}

// Product data structure matching frontend expectations
export interface ProductData {
  id: string;
  name: string;
  fullName: string;
  sku: string;
  salsifyId?: string | null;
  brand: string;
  brandInfo: BrandInfo | null;
  brandWebsiteUrl?: string | null;
  price?: string;
  images: string[];
  description: string;
  specifications: Array<{ label: string; value: string }>;
  sectionedSpecifications: Record<string, Array<{ label: string; value: string }>>;
  features: string[];
  guides: Array<{ name: string; type: string; size: string; url: string }>;
  specSheets: Array<{ name: string; type: string; size: string; url: string }>;
  availableLocales?: string[];
}

/**
 * Transform database product data into frontend ProductData format
 */
async function transformProductData(
  productRecord: any,
  assets: any[],
  documents: any[],
  brand: string
): Promise<ProductData> {
  const attributes = productRecord.attributes || {};
  const brandInfo = getBrandInfo(brand);

  const specifications: Array<{ label: string; value: string }> = [];
  const sectionedSpecifications: Record<string, Array<{ label: string; value: string }>> = {};
  
  for (const [sectionName, fieldNames] of Object.entries(fieldMapping)) {
    const sectionSpecs: Array<{ label: string; value: string }> = [];
    
    for (const fieldName of fieldNames) {
      if (attributes[fieldName] !== undefined && attributes[fieldName] !== null) {
        const value = attributes[fieldName];
        if (typeof value === 'string' || typeof value === 'number') {
          const spec = {
            label: fieldName,
            value: String(value),
          };
          specifications.push(spec);
          sectionSpecs.push(spec);
        }
      }
    }
    
    if (sectionSpecs.length > 0) {
      sectionedSpecifications[sectionName] = sectionSpecs;
    }
  }

  // Extract raw image URLs from assets
  const rawImageUrls = assets
    .filter((asset) => assetFields.includes(asset.assetType))
    .sort((a, b) => {
      const indexA = assetFields.indexOf(a.assetType);
      const indexB = assetFields.indexOf(b.assetType);
      return indexA - indexB;
    })
    .map((asset) => asset.sourceUrl || asset.url);

  // Filter out invalid/inaccessible image URLs
  const images = await filterValidImageUrls(rawImageUrls);

  // Categorize documents: Installation Guides go to guides, all other configured types go to specSheets
  // Display name uses documentType (e.g., "Technical Drawing"), URL uses fl_attachment with documentName for download filename
  const guides = documents
    .filter((doc) => doc.documentType === 'Installation Guides')
    .map((doc) => {
      const originalUrl = doc.sourceUrl || doc.url;
      return {
        name: doc.documentType,
        type: 'PDF',
        size: 'N/A',
        url: addCloudinaryAttachment(originalUrl, doc.documentName),
      };
    });

  const specSheets = documents
    .filter((doc) => doc.documentType !== 'Installation Guides' && documentFields.includes(doc.documentType))
    .map((doc) => {
      const originalUrl = doc.sourceUrl || doc.url;
      return {
        name: doc.documentType,
        type: 'PDF',
        size: 'N/A',
        url: addCloudinaryAttachment(originalUrl, doc.documentName),
      };
    });

  return {
    id: '',
    name: attributes['Short Product Name'] || productRecord.productName,
    fullName: productRecord.productName,
    sku: productRecord.sku,
    salsifyId: productRecord.salsifyId || null,
    brand,
    brandInfo,
    brandWebsiteUrl: attributes['Brand Website URL'] || null,
    price: attributes['Price'] || undefined,
    images,
    description: attributes['Description'] || `${productRecord.productName} - High-quality product from ${brand}`,
    specifications,
    sectionedSpecifications,
    features: attributes['Features'] ? (Array.isArray(attributes['Features']) ? attributes['Features'] : []) : [],
    guides,
    specSheets,
  };
}

/**
 * Fetch product details from external API by SKU
 * DEPRECATED: Now replaced with database lookup
 * Keeping for backward compatibility during migration
 */
async function fetchProductFromExternalApi(sku: string, brand: string): Promise<ProductData | null> {
  // TODO: Replace with actual external API call
  // Example: const response = await fetch(`${process.env.EXTERNAL_API_URL}/products/${sku}`);
  
  // Mock product data for demonstration
  const mockProducts: Record<string, Partial<ProductData>> = {
    'SH40-44-CH-CR': {
      name: 'Misca 6mm Frameless Shower Door',
      price: '$1,249.99',
      images: [
        'https://res.cloudinary.com/american-bath-group/image/upload/v1758641502/abg-graphics/original-images/produits-neptune/images/doors/misca/deco/Misca-door-1pc-ch-cr-astley-sh4834-deco.jpg',
        'https://res.cloudinary.com/american-bath-group/image/upload/v1761828581/abg-graphics/original-images/produits-neptune/images/doors/misca/crop/sh40-44/neptune-220538-misca-6mm-sh40-44-ch-cr-crop.jpg',
        'https://res.cloudinary.com/american-bath-group/image/upload/v1761828604/abg-graphics/original-images/produits-neptune/images/doors/misca/zoom/neptune-misca-header-zoom-ch-cl.jpg'
      ],
      description: 'The Misca frameless shower door combines elegant design with superior functionality. Featuring 6mm tempered glass and chrome finish, this door brings a modern, luxurious touch to any bathroom.',
      specifications: [
        { label: 'Door Width', value: '40-44 inches' },
        { label: 'Glass Thickness', value: '6mm tempered' },
        { label: 'Finish', value: 'Chrome' },
        { label: 'Glass Type', value: 'Clear' },
        { label: 'Installation Type', value: 'Frameless' },
        { label: 'Door Style', value: 'Pivot' },
        { label: 'Water Protection', value: 'Yes' },
        { label: 'Height', value: '72 inches' }
      ],
      guides: [
        { name: 'Installation Manual', type: 'PDF', size: '2.8 MB', url: '#' },
        { name: 'Measurement Guide', type: 'PDF', size: '1.5 MB', url: '#' },
        { name: 'Care & Maintenance', type: 'PDF', size: '900 KB', url: '#' }
      ],
      specSheets: [
        { name: 'Technical Specifications', type: 'PDF', size: '1.1 MB', url: '#' },
        { name: 'Warranty Information', type: 'PDF', size: '650 KB', url: '#' }
      ],
      features: [
        '6mm Tempered Safety Glass',
        'Frameless Design',
        'Chrome Finish Hardware',
        'Reversible Installation',
        'Easy Clean Glass Coating',
        'Limited Lifetime Warranty'
      ]
    },
    'SC-4K-2024': {
      name: 'Smart Home Security Camera 4K',
      price: '$199.99',
      images: [
        'https://images.unsplash.com/photo-1558002038-1055907df827?w=800&q=80',
        'https://images.unsplash.com/photo-1557324232-b8917d3c3dcb?w=800&q=80'
      ],
      description: '4K Ultra HD security camera with night vision, two-way audio, and smart motion detection. Keep your home safe with crystal-clear video quality.',
      specifications: [
        { label: 'Dimensions', value: '3.5 × 3.5 × 4.2 inches' },
        { label: 'Weight', value: '12 oz (340g)' },
        { label: 'Video Resolution', value: '4K (3840 × 2160)' },
        { label: 'Field of View', value: '130° diagonal' },
        { label: 'Night Vision Range', value: 'Up to 30 feet' },
        { label: 'Connectivity', value: 'Wi-Fi 6 (802.11ax)' },
        { label: 'Storage', value: 'MicroSD up to 256GB' },
        { label: 'Power', value: 'Wired or Battery' }
      ],
      guides: [
        { name: 'Installation Guide', type: 'PDF', size: '3.2 MB', url: '#' },
        { name: 'Mobile App Setup', type: 'PDF', size: '2.1 MB', url: '#' },
        { name: 'Network Configuration', type: 'PDF', size: '1.5 MB', url: '#' }
      ],
      specSheets: [
        { name: 'Technical Specifications', type: 'PDF', size: '1.1 MB', url: '#' },
        { name: 'Privacy & Security', type: 'PDF', size: '950 KB', url: '#' }
      ],
      features: [
        'Person Detection',
        'Package Detection',
        'Two-Way Audio',
        'HDR Video',
        'Weather Resistant (IP65)',
        'Cloud & Local Storage'
      ]
    },
    'UTIS-6032-L': {
      name: 'UTIS 60x32 Alcove Bathtub',
      price: '$899.99',
      images: [
        'https://res.cloudinary.com/american-bath-group/image/upload/v1732033057/abg-graphics/original-images/maax/images/utile/utis-6032/soak/maax-utis-6032-l-soak.jpg',
        'https://res.cloudinary.com/american-bath-group/image/upload/v1732033057/abg-graphics/original-images/maax/images/utile/utis-6032/deco/maax-utis-6032-l-deco.jpg'
      ],
      description: 'The UTIS bathtub offers exceptional comfort and durability with its high-gloss acrylic construction. Features an integrated tile flange and slip-resistant floor for safety.',
      specifications: [
        { label: 'Dimensions', value: '60" × 32" × 20.5"' },
        { label: 'Material', value: 'High-gloss acrylic' },
        { label: 'Installation Type', value: 'Alcove' },
        { label: 'Drain Position', value: 'Left' },
        { label: 'Capacity', value: '60 gallons' },
        { label: 'Weight', value: '80 lbs' },
        { label: 'Color', value: 'White' },
        { label: 'Warranty', value: 'Limited Lifetime' }
      ],
      guides: [
        { name: 'Installation Instructions', type: 'PDF', size: '2.3 MB', url: '#' },
        { name: 'Care & Maintenance', type: 'PDF', size: '1.1 MB', url: '#' },
        { name: 'Rough-In Guide', type: 'PDF', size: '850 KB', url: '#' }
      ],
      specSheets: [
        { name: 'Technical Specifications', type: 'PDF', size: '1.2 MB', url: '#' },
        { name: 'Warranty Information', type: 'PDF', size: '780 KB', url: '#' }
      ],
      features: [
        'High-Gloss Acrylic Finish',
        'Integrated Tile Flange',
        'Slip-Resistant Floor',
        'Easy to Clean Surface',
        'Pre-Leveled Base',
        'Limited Lifetime Warranty'
      ]
    },
    'DL-ENIGMA-X': {
      name: 'Enigma-X Sliding Shower Enclosure',
      price: '$1,599.99',
      images: [
        'https://images.unsplash.com/photo-1620626011761-996317b8d101?w=800&q=80',
        'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?w=800&q=80'
      ],
      description: 'The Enigma-X features a modern sliding door design with premium 3/8" tempered glass and brushed stainless steel hardware. This frameless enclosure combines style and functionality for a luxurious shower experience.',
      specifications: [
        { label: 'Width', value: '56-60 inches' },
        { label: 'Height', value: '76 inches' },
        { label: 'Glass Thickness', value: '3/8" (10mm) tempered' },
        { label: 'Finish', value: 'Brushed Stainless Steel' },
        { label: 'Door Type', value: 'Sliding' },
        { label: 'Glass Type', value: 'Clear' },
        { label: 'Installation', value: 'Corner or Alcove' },
        { label: 'Warranty', value: 'Limited Lifetime' }
      ],
      guides: [
        { name: 'Installation Manual', type: 'PDF', size: '4.1 MB', url: '#' },
        { name: 'Care & Cleaning Guide', type: 'PDF', size: '1.3 MB', url: '#' },
        { name: 'Assembly Instructions', type: 'PDF', size: '2.7 MB', url: '#' }
      ],
      specSheets: [
        { name: 'Technical Specifications', type: 'PDF', size: '1.4 MB', url: '#' },
        { name: 'Warranty Information', type: 'PDF', size: '890 KB', url: '#' }
      ],
      features: [
        'Frameless Design',
        '3/8" Tempered Glass',
        'Self-Closing Sliding Mechanism',
        'Brushed Stainless Steel Hardware',
        'Clear Glass with ShowerGuard Coating',
        'Reversible Installation',
        'Limited Lifetime Warranty'
      ]
    }
  };

  const productData = mockProducts[sku];
  if (!productData) return null;

  const brandInfo = getBrandInfo(brand);

  return {
    id: '', // Will be set from serial number
    sku,
    brand,
    brandInfo,
    ...productData,
  } as ProductData;
}

/**
 * Get product details from database with optional locale support
 * When locale is provided, returns localized content with fallback chain (fr-CA → en-CA → en-US)
 */
export async function getProductDetails(
  sku: string, 
  brand: string, 
  locale: SupportedLocale = DEFAULT_LOCALE
): Promise<ProductData | null> {
  console.log(`Fetching product from database for SKU: ${sku}, Brand: ${brand}, Locale: ${locale}`);
  
  // Use localized query which handles fallback automatically
  const { product, localizedProduct, assets, documents } = await storage.getProductWithAssetsLocalized(sku, brand, locale);
  
  if (!product) {
    console.log(`Product not found in database for SKU: ${sku}, Brand: ${brand}`);
    return null;
  }

  // Merge localized product data with base product, ensuring salsifyId is always from base product
  const productToUse = localizedProduct 
    ? { ...localizedProduct, salsifyId: product.salsifyId }
    : product;

  return await transformProductData(productToUse as any, assets, documents, brand);
}

/**
 * Look up product by serial number with optional locale support
 */
export async function lookupProductBySerial(
  serialNumber: string, 
  locale: SupportedLocale = DEFAULT_LOCALE
): Promise<ProductData | null> {
  // Get serial mapping from database
  const mapping = await storage.getSerialMapping(serialNumber);
  if (!mapping) {
    return null;
  }

  // Get product details with locale (with caching)
  const productData = await getProductDetails(mapping.sku, mapping.brand, locale);
  if (!productData) {
    return null;
  }

  // Set the serial number as the product ID
  productData.id = serialNumber;

  // Get available locales for this product
  const availableLocales = await storage.getAvailableLocales(mapping.sku, mapping.brand);
  productData.availableLocales = availableLocales;

  return productData;
}
