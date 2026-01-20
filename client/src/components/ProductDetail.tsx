import { Phone, Mail, Tag, Shield, FileText, Wrench, Info, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { useState } from 'react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { cn } from '@/lib/utils';
import { formatFieldLabel, formatSpecValue } from '@/lib/formatters';
import { applyCloudinaryAutoFormat } from '@/lib/cloudinary';
import { LocaleSelector } from './LocaleSelector';
import { useTranslation, useLocale } from '@/hooks/use-locale';
import { DOCUMENT_TYPE_TRANSLATIONS } from '@/lib/translations';
import { trackDocumentDownload, trackWarrantyClick } from '@/lib/analytics';
import { BazaarVoiceLoader, BazaarVoiceRatingSummary, BazaarVoiceReviews } from './BazaarVoice';
import { PartsListSection } from './PartsListSection';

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
  categoryEmails?: Record<string, string>;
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

interface ProductDetailProps {
  product: ProductData;
  serialNumber: string;
  onNewSearch?: () => void;
}

const sectionIcons: Record<string, typeof Tag> = {
  "Product Specifications": Tag,
  "Warranty Information": Shield,
  "Technical Information": FileText,
  "Installation & Care": Wrench,
  "Additional Information": Info,
};

// Map server-side section names to translation keys
const sectionTranslationKeys: Record<string, "productSpecifications" | "warrantyInformation" | "technicalInformation" | "installationAndCare" | "additionalInformation"> = {
  "Product Specifications": "productSpecifications",
  "Warranty Information": "warrantyInformation",
  "Technical Information": "technicalInformation",
  "Installation & Care": "installationAndCare",
  "Additional Information": "additionalInformation",
};

export default function ProductDetail({ product, serialNumber }: ProductDetailProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const translateDocumentName = (name: string): string => {
    const translation = DOCUMENT_TYPE_TRANSLATIONS[name];
    return translation ? translation[locale] : name;
  };

  const getContactEmail = (): string => {
    if (!product.brandInfo) return '';
    
    const categoryEmails = product.brandInfo.categoryEmails;
    if (categoryEmails) {
      const productCategory = product.specifications.find(
        spec => spec.label === 'Product Category'
      )?.value;
      
      if (productCategory && categoryEmails[productCategory]) {
        return categoryEmails[productCategory];
      }
    }
    
    return product.brandInfo.email;
  };
  const [touchStart, setTouchStart] = useState(0);
  const [touchEnd, setTouchEnd] = useState(0);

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

  const linkStyles = "text-base font-medium text-foreground underline decoration-2 decoration-black underline-offset-2 hover:bg-muted/50 transition-colors p-1 -m-1 rounded-md inline-block text-left";

  return (
    <div className="flex flex-col min-h-screen md:h-screen bg-background w-full md:overflow-hidden">
      {product.brand === 'Maax' && <BazaarVoiceLoader />}

      {/* Header */}
      <div 
        // Outer Container: Handles Background Color, Z-Index, and Relative positioning for the Logo
        className="relative w-full z-20 shrink-0"
        style={{ backgroundColor: product.brandInfo?.headerColor || '#000000' }}
      >
        {/* Inner Container: Handles Padding, Flex Layout, and Width Constraints (xl:max-w-screen-xl) */}
        <div className="text-white p-4 lg:px-6 lg:py-0 lg:h-[100px] flex items-center justify-between w-full xl:max-w-screen-xl xl:mx-auto">

          {/* Logo */}
          {/* md:absolute ... centers the logo relative to the Outer Container (Screen Width) on Tablet+ */}
          <div 
            className="h-10 lg:h-14 flex items-center transition-all md:absolute md:left-1/2 md:-translate-x-1/2" 
            data-testid="header-logo"
          >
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

          {/* Locale Selector */}
          {/* ml-auto pushes it to the right edge of the Inner Container */}
          <div className="flex items-center ml-auto">
            <LocaleSelector availableLocales={product.availableLocales} />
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
                          src={applyCloudinaryAutoFormat(image)}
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
                  src={applyCloudinaryAutoFormat(product.images[currentImageIndex])} 
                  alt="Product view" 
                  className="w-full h-full object-contain p-2 select-none"
                  draggable="false"
                />

                <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                    {currentImageIndex > 0 && (
                      <button 
                        onClick={prevImage}
                        className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/10 hover:bg-black/30 backdrop-blur-sm text-foreground p-2 rounded-full transition-colors z-10"
                      >
                        <ChevronLeft className="h-8 w-8" />
                      </button>
                    )}
                    {currentImageIndex < product.images.length - 1 && (
                      <button 
                         onClick={nextImage}
                         className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/10 hover:bg-black/30 backdrop-blur-sm text-foreground p-2 rounded-full transition-colors z-10"
                      >
                        <ChevronRight className="h-8 w-8" />
                      </button>
                    )}
                </div>
             </div>

             {/* Thumbnails */}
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
                      <img src={applyCloudinaryAutoFormat(img)} className="w-full h-full object-contain p-1" alt={`Thumbnail ${i + 1}`} />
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
                      src={applyCloudinaryAutoFormat(image)}
                      alt={`${product.fullName} - View ${index + 1}`}
                      className="w-full h-full object-contain select-none"
                      draggable="false"
                    />
                  </div>
                ))}
              </div>
            </div>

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

            {product.salsifyId && product.brand === 'Maax' && (
              <BazaarVoiceRatingSummary productId={product.salsifyId} />
            )}

            {/* Product Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 sm:gap-y-6 gap-x-4 text-sm border-y border-border py-6 bg-muted/5 rounded-sm">
              <div className="flex justify-between items-center sm:block">
                <span className="text-muted-foreground block sm:mb-1">{t("sku")}</span>
                <span className="font-medium text-base" data-testid="text-sku">{product.sku}</span>
              </div>

              <div className="flex justify-between items-center sm:block text-right sm:text-left">
                <span className="text-muted-foreground block sm:mb-1">{t("serialNumber")}</span>
                <span className="font-medium text-base" data-testid="text-serial">{product.id}</span>
              </div>

              {product.brandInfo && (
                 <div className="flex justify-between items-center sm:block">
                   <div className="text-muted-foreground sm:mb-1 flex items-center gap-1.5">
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

              {product.brandInfo && (
                 <div className="flex justify-between items-center sm:block text-right sm:text-left">
                    <div className="text-muted-foreground sm:mb-1 flex items-center justify-end sm:justify-start gap-1.5">
                       <Mail className="h-3.5 w-3.5" />
                       <span>{t("email")}</span>
                    </div>
                    <a 
                       href={`mailto:${getContactEmail()}`}
                       className="font-medium text-base underline decoration-2 decoration-black underline-offset-2 block break-all"
                    >
                      {getContactEmail()}
                    </a>
                 </div>
              )}
            </div>
          </div>

          {/* Accordion Menu */}
          <div className="w-full">
            <Accordion type="single" collapsible className="w-full">
              {Object.entries(product.sectionedSpecifications).map(([sectionName, specs]) => {
                const Icon = sectionIcons[sectionName] || Tag;
                const sectionId = sectionName.toLowerCase().replace(/\s+/g, '-');
                const translationKey = sectionTranslationKeys[sectionName];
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
                            <span className="text-muted-foreground font-medium">{formatFieldLabel(spec.label)}</span>
                            <span className="text-right max-w-[60%]">{formatSpecValue(spec.label, spec.value)}</span>
                          </div>
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}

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
                        const extension = file.type.toLowerCase() === 'pdf' ? '.pdf' : `.${file.type.toLowerCase()}`;
                        const filenameWithExt = `${file.name}${extension}`;
                        const downloadUrl = `/api/download?url=${encodeURIComponent(file.url)}&filename=${encodeURIComponent(filenameWithExt)}`;
                        const translatedName = translateDocumentName(file.name);
                        return (
                          <a
                            key={index}
                            href={downloadUrl}
                            className="flex w-full items-center justify-between p-1 -m-1 rounded-md hover:bg-muted/50 transition-colors"
                            data-testid={`document-file-${index}`}
                            onClick={() => trackDocumentDownload(product.sku, product.brand, file.name, file.name, locale)}
                          >
                            <span className="text-base font-medium text-foreground underline decoration-2 decoration-black underline-offset-2 text-left">
                              {translatedName}
                            </span>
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
                          onClick={() => trackWarrantyClick(serialNumber, product.sku, product.brand)}
                          data-testid="link-warranty-claim"
                        >
                          {t("submitWarrantyClaim")}
                        </a>
                      )}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              )}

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

              {product.salsifyId && product.brand === 'Maax' && (
                <AccordionItem value="reviews" data-testid="accordion-reviews" className="border-border">
                  <AccordionTrigger className="hover:no-underline py-4 text-lg">
                    <div className="flex items-center gap-3">
                      <Star className="h-5 w-5 text-muted-foreground" />
                      <span>{t("reviews")}</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="pt-2 pb-4">
                      <BazaarVoiceReviews productId={product.salsifyId} />
                    </div>
                  </AccordionContent>
                </AccordionItem>
              )}

              {/* Parts List Section - only shows if SKU has a parts list */}
              <PartsListSection sku={product.sku} />
            </Accordion>
          </div>
        </div>
      </div>
    </div>
  );
}