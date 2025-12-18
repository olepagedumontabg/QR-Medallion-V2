import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import ProductDetail from "@/components/ProductDetail";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { useLocale, useTranslation } from "@/hooks/use-locale";
import { trackProductLookup } from "@/lib/analytics";

type WarrantyFormField = 'name' | 'sku' | 'brand' | 'description';

interface WarrantyFormFieldMapping {
  field: WarrantyFormField;
  param: string;
}

interface BrandInfo {
  name: string;
  logo: string;
  favicon: string;
  phone: string;
  email: string;
  headerColor: string;
  maintenanceUrl: string;
  warrantyPageUrl?: string;
  warrantyFormUrl?: string;
  warrantyFormMappings?: WarrantyFormFieldMapping[];
}

interface ProductData {
  id: string;
  name: string;
  fullName: string;
  sku: string;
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

export default function ProductPage() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const { locale, setLocale } = useLocale();
  const { t } = useTranslation();
  const serialNumber = params.serialNumber;
  const trackedRef = useRef<string | null>(null);
  const { data: product, isLoading, error } = useQuery<ProductData>({
    queryKey: ["/api/products", serialNumber, locale],
    queryFn: async () => {
      const response = await fetch(`/api/products/${encodeURIComponent(serialNumber!)}?locale=${locale}`);
      if (!response.ok) {
        throw new Error('Product not found');
      }
      return response.json();
    },
    enabled: !!serialNumber,
  });

  // Auto-switch to first available locale if current locale is not available
  useEffect(() => {
    if (product?.availableLocales && product.availableLocales.length > 0) {
      if (!product.availableLocales.includes(locale)) {
        const firstAvailable = product.availableLocales[0] as typeof locale;
        console.log(`Current locale "${locale}" not available, switching to "${firstAvailable}"`);
        setLocale(firstAvailable);
      }
    }
  }, [product?.availableLocales, locale, setLocale]);

  // Track product lookup (only once per session per serial number)
  useEffect(() => {
    if (product && serialNumber && trackedRef.current !== serialNumber) {
      trackedRef.current = serialNumber;
      trackProductLookup(serialNumber, product.sku, product.brand, locale);
    }
  }, [product, serialNumber, locale]);

  useEffect(() => {
    if (product) {
      document.title = `${product.name} | ${product.brand}`;

      // Update all favicon and mobile meta tags based on brand
      if (product.brandInfo?.favicon) {
        const newFaviconUrl = product.brandInfo.favicon;

        // 1. Remove existing favicon links to force browser update
        const existingFavicons = document.querySelectorAll("link[rel='icon']") as NodeListOf<HTMLLinkElement>;
        existingFavicons.forEach(link => link.remove());

        // 2. Create and append a new favicon link with cache-busting
        const faviconLink = document.createElement('link');
        faviconLink.rel = 'icon';
        // Add cache-buster to the URL
        faviconLink.href = newFaviconUrl + (newFaviconUrl.includes('?') ? '&' : '?') + 'v=' + Date.now();
        faviconLink.type = 'image/png'; // Explicit type
        document.head.appendChild(faviconLink);

        // Update Apple Touch Icon for iOS devices (home screen icon)
        let appleTouchIcon = document.querySelector("link[rel='apple-touch-icon']") as HTMLLinkElement;
        if (!appleTouchIcon) {
          appleTouchIcon = document.createElement('link');
          appleTouchIcon.rel = 'apple-touch-icon';
          document.head.appendChild(appleTouchIcon);
        }
        // No cache-busting needed here, as iOS handles this differently
        appleTouchIcon.href = newFaviconUrl;

        // Update theme-color for Android Chrome (toolbar color)
        let themeColor = document.querySelector("meta[name='theme-color']") as HTMLMetaElement;
        if (!themeColor) {
          themeColor = document.createElement('meta');
          themeColor.name = 'theme-color';
          document.head.appendChild(themeColor);
        }
        themeColor.content = product.brandInfo.headerColor || '#ffffff';
      }
    } else {
      document.title = "Product Lookup";

      // Reset to default favicon and meta tags when no product is loaded
      // Reset logic uses the same remove/create pattern for reliability

      // 1. Remove existing favicon links
      const existingFavicons = document.querySelectorAll("link[rel='icon']") as NodeListOf<HTMLLinkElement>;
      existingFavicons.forEach(link => link.remove());

      // 2. Add default favicon back
      const defaultFaviconLink = document.createElement('link');
      defaultFaviconLink.rel = 'icon';
      defaultFaviconLink.href = "/favicon.png";
      defaultFaviconLink.type = 'image/png';
      document.head.appendChild(defaultFaviconLink);

      const appleTouchIcon = document.querySelector("link[rel='apple-touch-icon']") as HTMLLinkElement;
      if (appleTouchIcon) {
        appleTouchIcon.href = "/favicon.png";
      }

      const themeColor = document.querySelector("meta[name='theme-color']") as HTMLMetaElement;
      if (themeColor) {
        themeColor.content = '#ffffff';
      }
    }
  }, [product]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" data-testid="loader-product" />
        <p className="text-muted-foreground">{t("loadingProductDetails")}</p>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 text-center">
        <div className="max-w-md space-y-4">
          <h1 className="text-2xl font-semibold" data-testid="text-error-title">{t("productNotFound")}</h1>
          <p className="text-muted-foreground" data-testid="text-error-message">
            {t("productNotFoundMessage")} <span className="font-mono font-semibold">{serialNumber}</span>.
          </p>
          <p className="text-sm text-muted-foreground">
            {t("checkSerialNumber")}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
            <Button 
              onClick={() => setLocation("/")} 
              variant="default"
              data-testid="button-home"
            >
              {t("goToHomepage")}
            </Button>
            <Button 
              onClick={() => window.location.reload()} 
              variant="outline"
              data-testid="button-retry"
            >
              {t("tryAgain")}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <ProductDetail product={product} serialNumber={serialNumber || ''} />
    </div>
  );
}