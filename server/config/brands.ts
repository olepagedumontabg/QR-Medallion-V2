// Supported product fields that can be mapped to warranty form parameters
export type WarrantyFormField = 'name' | 'sku' | 'brand' | 'description';

// Mapping between a product field and the URL parameter name
export interface WarrantyFormFieldMapping {
  field: WarrantyFormField;  // Which product field to use (e.g., 'name', 'sku')
  param: string;              // What to call it in the URL (e.g., 'maax___product', 'model_number')
}

export interface BrandInfo {
  name: string;
  logo: string;
  favicon: string;
  phone: string;
  email: string;
  categoryEmails?: Record<string, string>;  // Optional category-specific email overrides
  headerColor: string;
  maintenanceUrl: string;
  warrantyPageUrl?: string;
  warrantyFormUrl?: string;
  warrantyFormMappings?: WarrantyFormFieldMapping[];
}

// List of available brand names for dropdowns
export const availableBrands = [
  "Neptune",
  "Maax",
  "Dreamline",
  "Randolph Morris",
  "Aquatic",
];

export const brandConfig: Record<string, BrandInfo> = {
  Neptune: {
    name: "Neptune",
    logo: "https://res.cloudinary.com/american-bath-group/image/upload/v1764347734/abg-graphics/logos/produits-neptune/svg/produits-neptune-2c-stacked.svg",
    favicon: "/neptune-favicon.ico",
    phone: "1-888-226-6899",
    email: "apresvente@produitsneptune.com",
    headerColor: "#FFFFFF",
    maintenanceUrl: "https://produitsneptune.com/services/product-maintenance",
    warrantyPageUrl: "https://produitsneptune.com/services/warranty",
    warrantyFormUrl: "https://produitsneptune.com/contact-us/general-inquiry",
    warrantyFormMappings: [
      { field: 'name', param: 'neptune___general_inquiry___product' },
      { field: 'sku', param: 'neptune___part_request___model' }
    ]
  },
  Maax: {
    name: "Maax",
    logo: "https://res.cloudinary.com/american-bath-group/image/upload/v1764702541/abg-graphics/logos/maax/maax-logo/png/maax-corporate-black.png",
    favicon: "/maax-favicon.ico",
    phone: "1-877-438-6229",
    email: "bsav@maax.com",
    categoryEmails: {
      "Tub Door": "bsav@maax.com",
      "Return Panel": "lsav@maax.com",
      "Shower Door": "lsav@maax.com",
      "Shower Enclosure": "lsav@maax.com"
    },
    headerColor: "#FFFFFF",
    maintenanceUrl: "https://maax.com/services/product-maintenance",
    warrantyPageUrl: "https://maax.com/services/warranty",
    warrantyFormUrl: "https://maax.com/services/contact/general-inquiry",
    warrantyFormMappings: [
      { field: 'name', param: 'maax___product' },
      { field: 'sku', param: 'maax___model' }
    ]
  },
  Dreamline: {
    name: "Dreamline",
    logo: "https://res.cloudinary.com/american-bath-group/image/upload/v1744651668/websites-product-info-and-content/dreamline/content/common/logo/dreamline-logo-black.svg",
    favicon: "/dreamline-favicon.ico",
    phone: "1-866-731-8378",
    email: "support@dreamline.com",
    headerColor: "#FFFFFF",
    maintenanceUrl: "https://dreamline.com/product-maintenance",
    warrantyPageUrl: "https://dreamline.com/warranty"
  },
  "Randolph Morris": {
    name: "Randolph Morris",
    logo: "https://res.cloudinary.com/american-bath-group/image/upload/v1757946100/abg-graphics/original-projects/vtb-maidstone/web/cre00502-vtb-resizingmarqueecontent/vtb-pro-phase-2-logos_randolph-morris-large.svg",
    favicon: "/dreamline-favicon.ico",
    phone: "1-833-446-0010",
    email: "customerservice@vintagetub.ca",
    headerColor: "#FFFFFF",
    maintenanceUrl: "https://www.vintagetub.ca/how-to-guides",
    warrantyPageUrl: "https://www.vintagetub.ca/customer-service/warranty"
  },
  Aquatic: {
    name: "Aquatic",
    logo: "https://res.cloudinary.com/american-bath-group/image/upload/v1626191095/abg-graphics/logos/aquatic/aquatic-logo/aquatic-09-4c.png",
    favicon: "https://res.cloudinary.com/american-bath-group/image/upload/v1763320174/websites-product-info-and-content/qr-medallion/favicons/aquatic-favicon.ico",
    phone: "1-800-945-2726",
    email: "support@aquaticbath.com",
    headerColor: "#FFFFFF",
    maintenanceUrl: "https://aquaticbath.com/product-maintenance",
    warrantyPageUrl: "https://aquaticbath.com/warranty"
  }
};

export function getBrandInfo(brandName: string): BrandInfo | null {
  return brandConfig[brandName] || null;
}
