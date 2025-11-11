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

interface BrandInfo {
  name: string;
  logo: string;
  phone: string;
  email: string;
  headerColor: string;
}

interface ProductData {
  id: string;
  name: string;
  sku: string;
  brand: string;
  brandInfo: BrandInfo | null;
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

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-md mx-auto bg-card shadow-lg min-h-screen">
        {/* Header */}
        <div 
          className="text-white py-3 px-6 flex items-center justify-center"
          style={{ backgroundColor: product.brandInfo?.headerColor || '#000000' }}
        >
          <div className="h-10 flex items-center" data-testid="header-logo">
            {product.brandInfo?.logo ? (
              <img 
                src={product.brandInfo.logo}
                alt={product.brand}
                className="h-10"
              />
            ) : (
              <span className="text-lg font-semibold">{product.brand}</span>
            )}
          </div>
        </div>

        {/* Image Gallery */}
        <div className="p-4">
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
                  alt={`${product.name} - View ${index + 1}`}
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
        <div className="px-6 space-y-6">
          <h1 className="text-xl font-semibold" data-testid="text-product-name">
            {product.name}
          </h1>

          {/* Product Details Grid */}
          <div className="grid grid-cols-2 gap-y-3 text-sm">
            <div className="text-muted-foreground">Medallion:</div>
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
          <Accordion type="single" collapsible className="w-full pb-8">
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
                    <div className="space-y-3 pt-2">
                      {specs.map((spec, index) => (
                        <div
                          key={index}
                          className="grid grid-cols-2 gap-4 text-sm"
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

            {/* Installation Guides Section */}
            {product.guides && product.guides.length > 0 && (
              <AccordionItem value="guides" data-testid="accordion-guides">
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5" />
                    <span>Installation Guides</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-2 pt-2">
                    {product.guides.map((file, index) => {
                      const downloadUrl = `/api/download?url=${encodeURIComponent(file.url)}&filename=${encodeURIComponent(file.name)}`;
                      return (
                        <a
                          key={index}
                          href={downloadUrl}
                          className="flex items-center justify-between p-3 bg-muted/50 rounded-md hover-elevate active-elevate-2 block"
                          data-testid={`guide-file-${index}`}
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

            {/* Specification Sheets & Technical Drawings Section */}
            {product.specSheets && product.specSheets.length > 0 && (
              <AccordionItem value="specsheets" data-testid="accordion-specsheets">
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5" />
                    <span>Technical Documents</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-2 pt-2">
                    {product.specSheets.map((file, index) => {
                      const downloadUrl = `/api/download?url=${encodeURIComponent(file.url)}&filename=${encodeURIComponent(file.name)}`;
                      return (
                        <a
                          key={index}
                          href={downloadUrl}
                          className="flex items-center justify-between p-3 bg-muted/50 rounded-md hover-elevate active-elevate-2 block"
                          data-testid={`specsheet-file-${index}`}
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

            {/* Additional Information - brand website link only */}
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
                    href="https://www.dreamline.com/products/bathtubs"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline hover-elevate p-2 -m-2 rounded-md inline-block"
                    data-testid="link-product-page"
                  >
                    View product on {product.brand} website
                  </a>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </div>
    </div>
  );
}
