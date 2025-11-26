import { Phone, Mail, Tag, Shield, FileText, Wrench, Info, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { cn } from '@/lib/utils';
import { formatFieldLabel, formatSpecValue } from '@/lib/formatters';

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

const sectionIcons: Record<string, typeof Tag> = {
  "Product Specifications": Tag,
  "Warranty Information": Shield,
  "Technical Information": FileText,
  "Installation & Care": Wrench,
  "Additional Information": Info,
};

export default function ProductDetail({ product }: ProductDetailProps) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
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

  const buildWarrantyFormUrl = (): string => {
    if (!product.brandInfo?.warrantyFormUrl) return '#';
    
    const mappings = product.brandInfo.warrantyFormMappings;
    if (!mappings || mappings.length === 0) return product.brandInfo.warrantyFormUrl;

    const queryParams = new URLSearchParams();
    
    // Iterate through each field mapping and add to query string
    mappings.forEach(mapping => {
      let value: string | undefined;
      
      // Get the value from the product based on the field name
      switch (mapping.field) {
        case 'name':
          value = product.fullName;
          break;
        case 'sku':
          value = product.sku;
          break;
        case 'brand':
          value = product.brand;
          break;
        case 'description':
          value = product.description;
          break;
      }
      
      // Add to query params if value exists
      if (value) {
        queryParams.append(mapping.param, value);
      }
    });

    const queryString = queryParams.toString();
    return queryString ? `${product.brandInfo.warrantyFormUrl}?${queryString}` : product.brandInfo.warrantyFormUrl;
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="max-w-md md:max-w-2xl lg:max-w-3xl w-full mx-auto bg-card shadow-lg min-h-screen md:rounded-lg md:min-h-auto">
        {/* Header */}
        <div 
          className="text-white py-3 md:py-4 px-6 flex items-center justify-center"
          style={{ backgroundColor: product.brandInfo?.headerColor || '#000000' }}
        >
          <div className="h-10 md:h-12 flex items-center" data-testid="header-logo">
            {product.brandInfo?.logo ? (
              <img 
                src={product.brandInfo.logo}
                alt={product.brand}
                className="h-10 md:h-12"
              />
            ) : (
              <span className="text-lg md:text-xl font-semibold">{product.brand}</span>
            )}
          </div>
        </div>

        {/* Image Gallery */}
        <div className="p-4 md:p-6">
          <div 
            className="bg-background rounded-lg overflow-hidden touch-pan-y relative"
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
          >
            <div 
              className="flex transition-transform duration-300 ease-out"
              style={{ transform: `translateX(-${currentImageIndex * 100}%)` }}
            >
              {product.images.map((image, index) => (
                <img
                  key={index}
                  src={image}
                  alt={`${product.fullName} - View ${index + 1}`}
                  className="w-full aspect-square object-cover select-none flex-shrink-0"
                  data-testid={index === currentImageIndex ? "img-product" : `img-product-${index}`}
                  draggable="false"
                />
              ))}
            </div>
          </div>

          {/* Image Navigation Dots */}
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
                  data-testid={`button-dot-${index}`}
                  aria-label={`View image ${index + 1}`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="px-6 md:px-8 space-y-6 md:space-y-8">
          <h1 className="text-xl md:text-2xl font-semibold" data-testid="text-product-name">
            {product.fullName}
          </h1>

          {/* Product Details Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-y-3 md:gap-y-4 text-sm md:text-base">
            <div className="text-muted-foreground">SKU:</div>
            <div className="font-medium text-right" data-testid="text-sku">
              {product.sku}
            </div>
            <div className="text-muted-foreground">Serial Number:</div>
            <div className="font-medium text-right" data-testid="text-serial">
              {product.id}
            </div>
          </div>

          {/* Contact Information */}
          {product.brandInfo && (
            <div className="space-y-3 pt-2">
              <a
                href={`tel:${product.brandInfo.phone}`}
                className="flex items-center gap-2 text-sm text-foreground hover-elevate active-elevate-2 p-2 -m-2 rounded-md"
                data-testid="link-phone"
              >
                <Phone className="h-4 w-4" />
                <span className="underline">After-sale service: {product.brandInfo.phone}</span>
              </a>
              <a
                href={`mailto:${product.brandInfo.email}`}
                className="flex items-center gap-2 text-sm text-foreground hover-elevate active-elevate-2 p-2 -m-2 rounded-md"
                data-testid="link-email"
              >
                <Mail className="h-4 w-4" />
                <span className="underline">{product.brandInfo.email}</span>
              </a>
            </div>
          )}

          {/* Accordion Menu */}
          <Accordion type="single" collapsible className="w-full pb-8 md:pb-12">
            {/* Dynamically render sections from sectionedSpecifications */}
            {Object.entries(product.sectionedSpecifications).map(([sectionName, specs]) => {
              const Icon = sectionIcons[sectionName] || Tag;
              const sectionId = sectionName.toLowerCase().replace(/\s+/g, '-');
              
              return (
                <AccordionItem key={sectionName} value={sectionId} data-testid={`accordion-${sectionId}`}>
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex items-center gap-3">
                      <Icon className="h-5 w-5" />
                      <span>{sectionName}</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-3 md:space-y-4 pt-2">
                      {specs.map((spec, index) => (
                        <div
                          key={index}
                          className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6 text-sm md:text-base"
                          data-testid={`spec-row-${sectionId}-${index}`}
                        >
                          <div className="text-muted-foreground">{formatFieldLabel(spec.label)}:</div>
                          <div className="text-right">{formatSpecValue(spec.label, spec.value)}</div>
                        </div>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              );
            })}

            {/* Documents Section - all documents from product_documents table */}
            {((product.guides && product.guides.length > 0) || (product.specSheets && product.specSheets.length > 0)) && (
              <AccordionItem value="documents" data-testid="accordion-documents">
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5" />
                    <span>Documents</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-2 pt-2">
                    {[...(product.guides || []), ...(product.specSheets || [])].map((file, index) => {
                      const downloadUrl = `/api/download?url=${encodeURIComponent(file.url)}&filename=${encodeURIComponent(file.name)}`;
                      return (
                        <a
                          key={index}
                          href={downloadUrl}
                          className="flex items-center justify-between p-3 bg-muted/50 rounded-md hover-elevate active-elevate-2 block"
                          data-testid={`document-file-${index}`}
                        >
                          <span className="text-sm">{file.name}</span>
                          <span className="text-xs text-muted-foreground">{file.type}</span>
                        </a>
                      );
                    })}
                  </div>
                </AccordionContent>
              </AccordionItem>
            )}

            {/* Warranty Section */}
            {product.brandInfo && (product.brandInfo.warrantyPageUrl || product.brandInfo.warrantyFormUrl) && (
              <AccordionItem value="warranty" data-testid="accordion-warranty">
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex items-center gap-3">
                    <Shield className="h-5 w-5" />
                    <span>Warranty</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-3 pt-2">
                    {product.brandInfo.warrantyPageUrl && (
                      <a
                        href={product.brandInfo.warrantyPageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline hover-elevate p-2 -m-2 rounded-md block"
                        data-testid="link-warranty-page"
                      >
                        View warranty information
                      </a>
                    )}
                    {product.brandInfo.warrantyFormUrl && (
                      <a
                        href={buildWarrantyFormUrl()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline hover-elevate p-2 -m-2 rounded-md block"
                        data-testid="link-warranty-form"
                      >
                        Submit warranty claim
                      </a>
                    )}
                  </div>
                </AccordionContent>
              </AccordionItem>
            )}

            {/* Maintenance and Care Section */}
            {product.brandInfo && (
              <AccordionItem value="maintenance" data-testid="accordion-maintenance">
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex items-center gap-3">
                    <Wrench className="h-5 w-5" />
                    <span>Maintenance and Care</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="pt-2">
                    <a
                      href={product.brandInfo.maintenanceUrl || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline hover-elevate p-2 -m-2 rounded-md inline-block"
                      data-testid="link-maintenance"
                    >
                      View maintenance and care instructions
                    </a>
                  </div>
                </AccordionContent>
              </AccordionItem>
            )}

            {/* Additional Information - brand website link only (conditionally shown) */}
            {product.brandWebsiteUrl && (
              <AccordionItem value="additional" data-testid="accordion-additional">
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex items-center gap-3">
                    <Info className="h-5 w-5" />
                    <span>Additional Information</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="pt-2">
                    <a
                      href={product.brandWebsiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline hover-elevate p-2 -m-2 rounded-md inline-block"
                      data-testid="link-product-page"
                    >
                      View product on website
                    </a>
                  </div>
                </AccordionContent>
              </AccordionItem>
            )}
          </Accordion>
        </div>
      </div>
    </div>
  );
}
