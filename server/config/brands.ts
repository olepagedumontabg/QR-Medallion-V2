export interface WarrantyFormParams {
  product?: string;  // Form parameter name for product name
  sku?: string;      // Form parameter name for SKU/model
}

export interface BrandInfo {
  name: string;
  logo: string;
  phone: string;
  email: string;
  headerColor: string;
  maintenanceUrl: string;
  warrantyPageUrl?: string;
  warrantyFormUrl?: string;
  warrantyFormParams?: WarrantyFormParams;
}

export const brandConfig: Record<string, BrandInfo> = {
  Neptune: {
    name: "Neptune",
    logo: "https://assets-us-01.kc-usercontent.com:443/931a268f-1a39-00d6-4333-52fed69876ac/2a7c5340-65a0-4582-9739-6849fffb8fef/produits-neptune-white.svg",
    phone: "1-866-463-7886",
    email: "info@produitsneptune.com",
    headerColor: "#97D700",
    maintenanceUrl: "https://produitsneptune.com/services/product-maintenance",
    warrantyPageUrl: "https://produitsneptune.com/services/warranty"
  },
  Maax: {
    name: "Maax",
    logo: "https://res.cloudinary.com/american-bath-group/image/upload/v1626460181/abg-graphics/logos/maax/maax-logo/png/maax-en-slogan-white.png",
    phone: "1-877-438-6229",
    email: "support@maax.com",
    headerColor: "#000000",
    maintenanceUrl: "https://maax.com/services/product-maintenance",
    warrantyPageUrl: "https://maax.com/services/warranty",
    warrantyFormUrl: "https://maax.com/services/contact/general-inquiry",
    warrantyFormParams: {
      product: "maax___product",
      sku: "maax___model"
    }
  },
  DreamLine: {
    name: "Dreamline",
    logo: "https://res.cloudinary.com/american-bath-group/image/upload/v1744654351/websites-product-info-and-content/dreamline/content/common/logo/dreamline-logo-white.png",
    phone: "1-866-731-8378",
    email: "support@dreamline.com",
    headerColor: "#2c3e50",
    maintenanceUrl: "https://dreamline.com/product-maintenance",
    warrantyPageUrl: "https://dreamline.com/warranty"
  }
};

export function getBrandInfo(brandName: string): BrandInfo | null {
  return brandConfig[brandName] || null;
}
