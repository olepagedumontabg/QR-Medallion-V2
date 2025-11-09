export interface BrandInfo {
  name: string;
  logo: string;
  phone: string;
  email: string;
  headerColor: string;
}

export const brandConfig: Record<string, BrandInfo> = {
  Neptune: {
    name: "Neptune",
    logo: "https://assets-us-01.kc-usercontent.com:443/931a268f-1a39-00d6-4333-52fed69876ac/2a7c5340-65a0-4582-9739-6849fffb8fef/produits-neptune-white.svg",
    phone: "1-866-463-7886",
    email: "info@produitsneptune.com",
    headerColor: "#000000"
  },
  Maax: {
    name: "Maax",
    logo: "https://res.cloudinary.com/american-bath-group/image/upload/v1622044910/websites-product-info-and-content/maax/content/common/logo/maax-us-logo.svg",
    phone: "1-877-438-6229",
    email: "support@maax.com",
    headerColor: "#1a1a1a"
  },
  DreamLine: {
    name: "DreamLine",
    logo: "https://res.cloudinary.com/american-bath-group/image/upload/v1744654351/websites-product-info-and-content/dreamline/content/common/logo/dreamline-logo-white.png",
    phone: "1-866-731-8378",
    email: "support@dreamline.com",
    headerColor: "#2c3e50"
  },
  SecureVision: {
    name: "SecureVision",
    logo: "https://via.placeholder.com/150x40/000000/FFFFFF?text=SecureVision",
    phone: "1-800-555-0123",
    email: "support@securevision.com",
    headerColor: "#1e3a8a"
  }
};

export function getBrandInfo(brandName: string): BrandInfo | null {
  return brandConfig[brandName] || null;
}
