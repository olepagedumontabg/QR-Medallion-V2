import { Phone, Mail, Tag, Shield, FileText, Wrench, Info, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { cn } from '@/lib/utils';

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
  guides: Array<{ name: string; type: string; size: string }>;
  specSheets: Array<{ name: string; type: string; size: string }>;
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
                          <div className="text-muted-foreground">{spec.label}:</div>
                          <div className="text-right">{spec.value}</div>
                        </div>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              );
            })}

            <AccordionItem value="warranty" data-testid="accordion-warranty">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <Shield className="h-5 w-5" />
                  <span>Warranty Information</span>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-3 pt-2 text-sm">
                  <p className="text-muted-foreground">
                    This product comes with a limited lifetime warranty covering manufacturing defects.
                  </p>
                  {product.specSheets && product.specSheets.some(s => s.name.includes('Warranty')) && (
                    <div className="space-y-2">
                      {product.specSheets
                        .filter(s => s.name.includes('Warranty'))
                        .map((file, index) => (
                          <div
                            key={index}
                            className="flex items-center justify-between p-3 bg-muted/50 rounded-md"
                            data-testid={`warranty-file-${index}`}
                          >
                            <span className="text-sm">{file.name}</span>
                            <span className="text-xs text-muted-foreground">{file.size}</span>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="technical" data-testid="accordion-technical">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5" />
                  <span>Technical Information</span>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-3 pt-2">
                  {product.features && product.features.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-sm font-medium">Key Features:</p>
                      <ul className="space-y-2 text-sm text-muted-foreground">
                        {product.features.map((feature, index) => (
                          <li key={index} className="flex items-start gap-2">
                            <span className="text-primary mt-0.5">•</span>
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {product.specSheets && product.specSheets.some(s => s.name.includes('Technical')) && (
                    <div className="space-y-2 mt-4">
                      {product.specSheets
                        .filter(s => s.name.includes('Technical'))
                        .map((file, index) => (
                          <div
                            key={index}
                            className="flex items-center justify-between p-3 bg-muted/50 rounded-md"
                            data-testid={`technical-file-${index}`}
                          >
                            <span className="text-sm">{file.name}</span>
                            <span className="text-xs text-muted-foreground">{file.size}</span>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="installation" data-testid="accordion-installation">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <Wrench className="h-5 w-5" />
                  <span>Installation & Care</span>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-3 pt-2">
                  <p className="text-sm text-muted-foreground">
                    Download installation guides and care instructions:
                  </p>
                  {product.guides && product.guides.length > 0 && (
                    <div className="space-y-2">
                      {product.guides.map((file, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-3 bg-muted/50 rounded-md hover-elevate"
                          data-testid={`guide-file-${index}`}
                        >
                          <span className="text-sm">{file.name}</span>
                          <span className="text-xs text-muted-foreground">{file.size}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="additional" data-testid="accordion-additional">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <Info className="h-5 w-5" />
                  <span>Additional Information</span>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-3 pt-2 text-sm">
                  <p className="text-muted-foreground">{product.description}</p>
                  {product.price && (
                    <div className="pt-2">
                      <span className="text-muted-foreground">Price: </span>
                      <span className="text-lg font-semibold text-primary">{product.price}</span>
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </div>
    </div>
  );
}
