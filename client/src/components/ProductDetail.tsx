import { Phone, Mail, Tag, Shield, FileText, Wrench, Info, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { cn } from '@/lib/utils';
import { formatFieldLabel, formatSpecValue, formatDocumentType, optimizeCloudinaryUrl } from '@/lib/formatters';
import { LocaleSelector } from '@/components/LocaleSelector';
import { useTranslation, useLocale } from '@/hooks/use-locale';
import type { TranslationKey } from '@/lib/translations';
import { FIELD_NAME_TRANSLATIONS } from '@/lib/translations';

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
}

interface ProductDetailProps {
  product: ProductData;
  onNewSearch?: () => void;
}

const sectionIconKeys: Record<string, typeof Tag> = {
  "productSpecifications": Tag,
  "warrantyInformation": Shield,
  "technicalInformation": FileText,
  "installationAndCare": Wrench,
  "additionalInformation": Info,
};

const sectionKeyMap: Record<string, TranslationKey> = {
  "Product Specifications": "productSpecifications",
  "Warranty Information": "warrantyInformation",
  "Technical Information": "technicalInformation",
  "Installation & Care": "installationAndCare",
  "Additional Information": "additionalInformation",
};

export default function ProductDetail({ product }: ProductDetailProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [touchStart, setTouchStart] = useState(0);
  const [touchEnd, setTouchEnd] = useState(0);

  // Translate field labels based on current locale
  const translateFieldLabel = (label: string): string => {
    const cleanLabel = formatFieldLabel(label);
    return FIELD_NAME_TRANSLATIONS[cleanLabel]?.[locale] || cleanLabel;
  };

  const minSwipeDistance = 50;

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(0);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return;

    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > minSwipeDistance;
    const isRightSwipe = distance < -minSwipeDistance;

    if (isLeftSwipe && currentImageIndex < product.images.length - 1) {
      setCurrentImageIndex(prev => prev + 1);
    }
    if (isRightSwipe && currentImageIndex > 0) {
      setCurrentImageIndex(prev => prev - 1);
    }
  };

  const nextImage = () => {
    if (currentImageIndex < product.images.length - 1) setCurrentImageIndex(prev => prev + 1);
  };
  const prevImage = () => {
    if (currentImageIndex > 0) setCurrentImageIndex(prev => prev - 1);
  };

  const buildWarrantyFormUrl = (): string => {
    if (!product.brandInfo?.warrantyFormUrl) return '#';

    const mappings = product.brandInfo.warrantyFormMappings;
    if (!mappings || mappings.length === 0) return product.brandInfo.warrantyFormUrl;

    const queryParams = new URLSearchParams();

    mappings.forEach(mapping => {
      let value: string | undefined;
      switch (mapping.field) {
        case 'name': value = product.fullName; break;
        case 'sku': value = product.sku; break;
        case 'brand': value = product.brand; break;
        case 'description': value = product.description; break;
      }
      if (value) queryParams.append(mapping.param, value);
    });

    const queryString = queryParams.toString();
    return queryString ? `${product.brandInfo.warrantyFormUrl}?${queryString}` : product.brandInfo.warrantyFormUrl;
  };

  // Consistent link styling for Documents, Warranty, etc.
  const linkStyles = "text-base font-medium text-foreground underline decoration-2 decoration-black underline-offset-2 hover:bg-muted/50 transition-colors p-1 -m-1 rounded-md inline-block text-left";

  return (
    <div className="flex flex-col min-h-screen md:h-screen bg-background w-full md:overflow-hidden">

      {/* Header */}
      <div 
        className="text-white py-4 px-6 lg:py-0 lg:h-[100px] flex items-center justify-center shrink-0 w-full z-20 relative transition-all"
        style={{ backgroundColor: product.brandInfo?.headerColor || '#000000' }}
      >
        <div className="flex items-center justify-between w-full xl:max-w-screen-xl">
          <div className="flex-1" />
          <div className="h-10 lg:h-14 flex items-center transition-all" data-testid="header-logo">
            {product.brandInfo?.logo ? (
              <img 
                src={product.brandInfo.logo}
                alt={product.brand}
                className="h-full object-contain"
              />
            ) : (
              <span className="text-xl lg:text-3xl font-semibold">{product.brand}</span>
            )}
          </div>
          <div className="flex-1 flex justify-end">
            <LocaleSelector />
          </div>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="flex-1 md:grid md:grid-cols-2 md:overflow-hidden xl:max-w-screen-xl xl:mx-auto xl:w-full">

        {/* LEFT COLUMN (Images) */}
        <div className="bg-white md:border-r border-border md:overflow-y-auto lg:overflow-hidden md:p-4 lg:p-6 lg:flex lg:flex-col lg:items-center lg:justify-center">

          {/* VIEW 1: TABLET PORTRAIT STACK */}
          <div className="hidden md:block lg:hidden">
             <div className="flex flex-col w-full gap-4">
                {product.images.map((image, index) => (
                  <div key={index} className="w-full relative border border-border/10">
                     <div className="aspect-square w-full relative bg-white">
                        <img
                          src={optimizeCloudinaryUrl(image)}
                          alt={`${product.fullName} - View ${index + 1}`}
                          className="absolute inset-0 w-full h-full object-center object-contain"
                          loading={index === 0 ? "eager" : "lazy"}
                        />
                     </div>
                  </div>
                ))}
             </div>
          </div>

          {/* VIEW 2: DESKTOP / TABLET LANDSCAPE CAROUSEL */}
          <div className="hidden lg:flex flex-col gap-10 w-full h-full max-h-full min-h-0 justify-center items-center">
             <div 
               className="relative aspect-square w-full max-w-[calc(100vh-450px)] bg-white border border-border/10 rounded-lg group touch-pan-y"
               onTouchStart={onTouchStart}
               onTouchMove={onTouchMove}
               onTouchEnd={onTouchEnd}
             >
                <img 
                  src={optimizeCloudinaryUrl(product.images[currentImageIndex])} 
                  alt={t("productView")} 
                  className="w-full h-full object-contain p-2 select-none"
                  draggable="false"
                />

                {/* Desktop Hover Arrows */}
                <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                    {currentImageIndex > 0 && (
                      <button 
                        onClick={prevImage}
                        aria-label={t("previousImage")}
                        className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/10 hover:bg-black/30 backdrop-blur-sm text-foreground p-2 rounded-full transition-colors z-10"
                      >
                        <ChevronLeft className="h-8 w-8" />
                      </button>
                    )}
                    {currentImageIndex < product.images.length - 1 && (
                      <button 
                         onClick={nextImage}
                         aria-label={t("nextImage")}
                         className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/10 hover:bg-black/30 backdrop-blur-sm text-foreground p-2 rounded-full transition-colors z-10"
                      >
                        <ChevronRight className="h-8 w-8" />
                      </button>
                    )}
                </div>
             </div>

             {/* Thumbnails Row - Increased size */}
             {product.images.length > 1 && (
               <div className="flex gap-4 overflow-x-auto pb-2 px-1 w-full justify-center">
                  {product.images.map((img, i) => (
                    <button 
                      key={i} 
                      onClick={() => setCurrentImageIndex(i)}
                      className={cn(
                        "h-28 w-28 shrink-0 border-2 rounded-md overflow-hidden bg-white transition-all",
                        currentImageIndex === i ? "border-primary opacity-100 ring-2 ring-primary/20" : "border-transparent opacity-60 hover:opacity-100"
                      )}
                    >
                      <img src={optimizeCloudinaryUrl(img)} className="w-full h-full object-contain p-1" alt={`${t("productView")} ${i + 1} ${t("imageOfCount")} ${product.images.length}`} />
                    </button>
                  ))}
               </div>
             )}
          </div>

          {/* VIEW 3: MOBILE CAROUSEL */}
          <div className="md:hidden p-4">
            <div 
              className="bg-background rounded-lg overflow-hidden touch-pan-y relative w-full aspect-square"
              onTouchStart={onTouchStart}
              onTouchMove={onTouchMove}
              onTouchEnd={onTouchEnd}
            >
              <div 
                className="flex h-full transition-transform duration-300 ease-out"
                style={{ transform: `translateX(-${currentImageIndex * 100}%)` }}
              >
                {product.images.map((image, index) => (
                  <div key={index} className="min-w-full h-full flex items-center justify-center bg-white">
                    <img
                      src={optimizeCloudinaryUrl(image)}
                      alt={`${product.fullName} - View ${index + 1}`}
                      className="w-full h-full object-contain select-none"
                      draggable="false"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Mobile Dots */}
            {product.images.length > 1 && (
              <div className="flex justify-center gap-2 mt-4">
                {product.images.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => setCurrentImageIndex(index)}
                    className={cn(
                      "h-2 rounded-full transition-all",
                      currentImageIndex === index
                        ? "w-8 bg-foreground"
                        : "w-2 bg-muted-foreground/30"
                    )}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (Info) */}
        <div className="p-4 lg:p-6 space-y-8 bg-background md:overflow-y-auto md:h-full">

          <div className="space-y-6">
            <h1 className="text-2xl md:text-3xl lg:text-4xl font-semibold leading-tight text-foreground" data-testid="text-product-name">
              {product.fullName}
            </h1>

            {/* Combined Product Information Grid: SKU, Serial, Phone, Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 sm:gap-y-6 gap-x-4 text-sm border-y border-border py-6 bg-muted/5 rounded-sm">
              {/* SKU */}
              <div className="flex justify-between sm:block">
                <span className="text-muted-foreground block mb-1">{t("sku")}</span>
                <span className="font-medium text-base" data-testid="text-sku">{product.sku}</span>
              </div>

              {/* Serial */}
              <div className="flex justify-between sm:block text-right sm:text-left">
                <span className="text-muted-foreground block mb-1">{t("serialNumber")}</span>
                <span className="font-medium text-base" data-testid="text-serial">{product.id}</span>
              </div>

              {/* Phone - Removed pt-2 */}
              {product.brandInfo && (
                 <div className="flex justify-between sm:block">
                   <div className="text-muted-foreground mb-1 flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5" />
                      <span>{t("afterSaleService")}</span>
                   </div>
                   <a 
                      href={`tel:${product.brandInfo.phone}`}
                      className="font-medium text-base underline decoration-2 decoration-black underline-offset-2 block"
                   >
                     {product.brandInfo.phone}
                   </a>
                 </div>
              )}

              {/* Email - Removed pt-2 */}
              {product.brandInfo && (
                 <div className="flex justify-between sm:block text-right sm:text-left">
                    <div className="text-muted-foreground mb-1 flex items-center justify-end sm:justify-start gap-1.5">
                       <Mail className="h-3.5 w-3.5" />
                       <span>{t("email")}</span>
                    </div>
                    <a 
                       href={`mailto:${product.brandInfo.email}`}
                       className="font-medium text-base underline decoration-2 decoration-black underline-offset-2 block break-all"
                    >
                      {product.brandInfo.email}
                    </a>
                 </div>
              )}
            </div>
          </div>

          {/* Accordion Menu */}
          <div className="w-full">
            <Accordion type="single" collapsible className="w-full">
              {Object.entries(product.sectionedSpecifications).map(([sectionName, specs]) => {
                const translationKey = sectionKeyMap[sectionName];
                const Icon = translationKey ? sectionIconKeys[translationKey] : Tag;
                const sectionId = sectionName.toLowerCase().replace(/\s+/g, '-');
                const displayName = translationKey ? t(translationKey) : sectionName;

                return (
                  <AccordionItem key={sectionName} value={sectionId} data-testid={`accordion-${sectionId}`} className="border-border">
                    <AccordionTrigger className="hover:no-underline py-4 text-lg">
                      <div className="flex items-center gap-3">
                        <Icon className="h-5 w-5 text-muted-foreground" />
                        <span>{displayName}</span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-0 pt-2 pb-4">
                        {specs.map((spec, index) => (
                          <div
                            key={index}
                            className="flex justify-between py-3 px-2 text-sm border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors"
                            data-testid={`spec-row-${sectionId}-${index}`}
                          >
                            <span className="text-muted-foreground font-medium">{translateFieldLabel(spec.label)}</span>
                            <span className="text-right max-w-[60%]">{formatSpecValue(spec.label, spec.value)}</span>
                          </div>
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}

              {/* Documents - Updated to remove boxes and stack links */}
              {((product.guides && product.guides.length > 0) || (product.specSheets && product.specSheets.length > 0)) && (
                <AccordionItem value="documents" data-testid="accordion-documents" className="border-border">
                  <AccordionTrigger className="hover:no-underline py-4 text-lg">
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-muted-foreground" />
                      <span>{t("documents")}</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="flex flex-col items-start gap-3 pt-2 pb-4">
                      {[...(product.guides || []), ...(product.specSheets || [])].map((file, index) => {
                        return (
                          <a
                            key={index}
                            href={file.url}
                            // Changed to flex, w-full, and justify-between to push items to edges
                            className="flex w-full items-center justify-between p-1 -m-1 rounded-md hover:bg-muted/50 transition-colors"
                            data-testid={`document-file-${index}`}
                          >
                            {/* Wrapped name in span to keep the underline style specific to the text */}
                            <span className="text-base font-medium text-foreground underline decoration-2 decoration-black underline-offset-2 text-left">
                              {formatDocumentType(file.name)}
                            </span>
                            {/* File type with margin-left (ml-4) for spacing and shrink-0 to prevent wrapping */}
                            <span className="text-muted-foreground text-xs ml-4 shrink-0">
                              ({file.type})
                            </span>
                          </a>
                        );
                      })}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              )}

              {/* Warranty */}
              {product.brandInfo && (product.brandInfo.warrantyPageUrl || product.brandInfo.warrantyFormUrl) && (
                <AccordionItem value="warranty" data-testid="accordion-warranty" className="border-border">
                  <AccordionTrigger className="hover:no-underline py-4 text-lg">
                    <div className="flex items-center gap-3">
                      <Shield className="h-5 w-5 text-muted-foreground" />
                      <span>{t("warranty")}</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="flex flex-col items-start gap-3 pt-2 pb-4">
                      {product.brandInfo.warrantyPageUrl && (
                        <a
                          href={product.brandInfo.warrantyPageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={linkStyles}
                        >
                          {t("viewWarrantyInformation")}
                        </a>
                      )}
                      {product.brandInfo.warrantyFormUrl && (
                        <a
                          href={buildWarrantyFormUrl()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={linkStyles}
                        >
                          {t("submitWarrantyClaim")}
                        </a>
                      )}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              )}

              {/* Maintenance */}
              {product.brandInfo && (
                <AccordionItem value="maintenance" data-testid="accordion-maintenance" className="border-border">
                  <AccordionTrigger className="hover:no-underline py-4 text-lg">
                    <div className="flex items-center gap-3">
                      <Wrench className="h-5 w-5 text-muted-foreground" />
                      <span>{t("maintenanceAndCare")}</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="pt-2 pb-4">
                      <a
                        href={product.brandInfo.maintenanceUrl || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={linkStyles}
                      >
                        {t("viewMaintenanceInstructions")}
                      </a>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              )}

              {/* Additional */}
              {product.brandWebsiteUrl && (
                <AccordionItem value="additional" data-testid="accordion-additional" className="border-border">
                  <AccordionTrigger className="hover:no-underline py-4 text-lg">
                    <div className="flex items-center gap-3">
                      <Info className="h-5 w-5 text-muted-foreground" />
                      <span>{t("additionalInformation")}</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="pt-2 pb-4">
                      <a
                        href={product.brandWebsiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={linkStyles}
                      >
                        {t("viewProductOnWebsite")}
                      </a>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              )}
            </Accordion>
          </div>
        </div>
      </div>
    </div>
  );
}