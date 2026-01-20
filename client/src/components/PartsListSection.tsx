import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Package, Plus, Minus, ShoppingCart, Check, AlertCircle, ZoomIn, ZoomOut, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { usePartsCart } from '@/hooks/use-parts-cart';
import { useLocale, useTranslation } from '@/hooks/use-locale';
import { applyCloudinaryAutoFormat } from '@/lib/cloudinary';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface Part {
  id: number;
  partNumber: number;
  name: string;
  nameEn: string;
  nameFr: string | null;
  nameEs: string | null;
  defaultQuantity: number;
  isOptional: boolean;
  imageUrl: string | null;
  diagramPage: number | null;
  hotspot: {
    x: number;
    y: number;
    width: number;
    height: number;
  } | null;
}

interface DiagramPage {
  pageNumber: number;
  imageUrl: string;
}

interface PartsListData {
  id: number;
  sku: string;
  brand: string;
  name: string;
  diagramPages: DiagramPage[];
  parts: Part[];
}

interface PartsListSectionProps {
  sku: string;
}

export function PartsListSection({ sku }: PartsListSectionProps) {
  const { locale } = useLocale();
  const { t } = useTranslation();
  const { addItem, getItemQuantity, items, removeItem, updateQuantity, totalItems, clearCart } = usePartsCart();
  const [selectedPart, setSelectedPart] = useState<Part | null>(null);
  const [diagramZoom, setDiagramZoom] = useState(1);
  const [showDiagramModal, setShowDiagramModal] = useState(false);
  const [activeDiagramPage, setActiveDiagramPage] = useState(0);

  const { data: partsList, isLoading, error } = useQuery<PartsListData>({
    queryKey: ['/api/parts-list', sku, locale],
    queryFn: async () => {
      const response = await fetch(`/api/parts-list/${sku}?locale=${locale}`);
      if (!response.ok) {
        if (response.status === 404) {
          return null;
        }
        throw new Error('Failed to fetch parts list');
      }
      return response.json();
    },
  });

  if (isLoading) {
    return null;
  }

  if (error || !partsList) {
    return null;
  }

  const getLocalizedName = (part: Part): string => {
    if (locale.startsWith('fr') && part.nameFr) return part.nameFr;
    if (locale.startsWith('es') && part.nameEs) return part.nameEs;
    return part.nameEn;
  };

  const includedParts = partsList.parts.filter(p => !p.isOptional);
  const optionalParts = partsList.parts.filter(p => p.isOptional);

  const handleAddToCart = (part: Part) => {
    addItem({
      partId: part.id,
      partNumber: part.partNumber,
      name: getLocalizedName(part),
      isOptional: part.isOptional,
    }, 1);
  };

  const currentDiagramPage = partsList.diagramPages[activeDiagramPage];

  const CartSummary = () => (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" className="relative" data-testid="button-open-cart">
          <ShoppingCart className="h-4 w-4 mr-2" />
          {t("viewCart")}
          {totalItems > 0 && (
            <Badge className="absolute -top-2 -right-2 h-5 w-5 flex items-center justify-center p-0 text-xs">
              {totalItems}
            </Badge>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            {t("partsCart")}
          </SheetTitle>
          <SheetDescription>
            {items.length === 0 
              ? t("cartEmpty")
              : `${totalItems} ${t("itemsInCart")}`
            }
          </SheetDescription>
        </SheetHeader>
        <div className="mt-6 space-y-4">
          {items.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <ShoppingCart className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>{t("noItemsInCart")}</p>
            </div>
          ) : (
            <>
              {items.map(item => (
                <div 
                  key={item.partId} 
                  className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                  data-testid={`cart-item-${item.partId}`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="shrink-0">#{item.partNumber}</Badge>
                      {item.isOptional && (
                        <Badge variant="outline" className="shrink-0 text-xs">{t("optional")}</Badge>
                      )}
                    </div>
                    <p className="text-sm font-medium mt-1 truncate">{item.name}</p>
                  </div>
                  <div className="flex items-center gap-2 ml-4">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => updateQuantity(item.partId, item.quantity - 1)}
                      data-testid={`button-decrease-${item.partId}`}
                    >
                      <Minus className="h-3 w-3" />
                    </Button>
                    <span className="w-8 text-center font-medium">{item.quantity}</span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => updateQuantity(item.partId, item.quantity + 1)}
                      data-testid={`button-increase-${item.partId}`}
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              ))}
              <div className="pt-4 border-t">
                <Button 
                  variant="destructive" 
                  className="w-full"
                  onClick={clearCart}
                  data-testid="button-clear-cart"
                >
                  {t("clearCart")}
                </Button>
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );

  const PartCircleImage = ({ part, size = 'md' }: { part: Part; size?: 'sm' | 'md' | 'lg' }) => {
    const sizeClasses = {
      sm: 'w-10 h-10 text-xs',
      md: 'w-14 h-14 text-sm',
      lg: 'w-20 h-20 text-base',
    };
    
    const isInCart = getItemQuantity(part.id) > 0;
    
    if (part.imageUrl) {
      return (
        <div 
          className={`${sizeClasses[size]} rounded-full overflow-hidden border-2 ${isInCart ? 'border-primary ring-2 ring-primary/20' : 'border-border'} bg-muted flex-shrink-0`}
        >
          <img 
            src={applyCloudinaryAutoFormat(part.imageUrl)} 
            alt={getLocalizedName(part)}
            className="w-full h-full object-cover"
          />
        </div>
      );
    }
    
    return (
      <div 
        className={`${sizeClasses[size]} rounded-full border-2 ${isInCart ? 'border-primary bg-primary/10 ring-2 ring-primary/20' : 'border-border bg-muted'} flex items-center justify-center flex-shrink-0 font-bold`}
      >
        {part.partNumber}
      </div>
    );
  };

  const PartCard = ({ part }: { part: Part }) => {
    const quantityInCart = getItemQuantity(part.id);
    const isInCart = quantityInCart > 0;

    return (
      <Card 
        className={`overflow-hidden transition-all hover-elevate ${isInCart ? 'ring-2 ring-primary' : ''}`}
        data-testid={`part-card-${part.id}`}
      >
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <PartCircleImage part={part} size="md" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <Badge variant="secondary">#{part.partNumber}</Badge>
                {part.isOptional && (
                  <Badge variant="outline" className="text-xs">{t("optional")}</Badge>
                )}
              </div>
              <h4 className="font-medium text-sm leading-tight">{getLocalizedName(part)}</h4>
              <p className="text-xs text-muted-foreground mt-1">
                {t("qty")}: {part.defaultQuantity}
              </p>
            </div>
          </div>
          
          <div className="mt-3 flex items-center gap-2">
            {isInCart ? (
              <div className="flex items-center gap-2 w-full">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => updateQuantity(part.id, quantityInCart - 1)}
                  data-testid={`button-part-decrease-${part.id}`}
                >
                  <Minus className="h-3 w-3" />
                </Button>
                <span className="flex-1 text-center font-medium">{quantityInCart}</span>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => updateQuantity(part.id, quantityInCart + 1)}
                  data-testid={`button-part-increase-${part.id}`}
                >
                  <Plus className="h-3 w-3" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-primary"
                  data-testid={`button-part-added-${part.id}`}
                >
                  <Check className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => handleAddToCart(part)}
                data-testid={`button-add-part-${part.id}`}
              >
                <Plus className="h-3 w-3 mr-1" />
                {t("addToCart")}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  const DiagramView = () => {
    if (!currentDiagramPage) {
      return (
        <div className="bg-muted/30 border border-dashed border-border rounded-lg p-8 text-center">
          <Package className="h-16 w-16 mx-auto mb-4 text-muted-foreground/50" />
          <p className="text-muted-foreground">{t("noDiagramAvailable")}</p>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <div 
          className="relative bg-white rounded-lg overflow-hidden border border-border cursor-pointer group"
          onClick={() => setShowDiagramModal(true)}
          data-testid="diagram-container"
        >
          <div 
            className="relative overflow-auto max-h-[400px]"
            style={{ transform: `scale(${diagramZoom})`, transformOrigin: 'top left' }}
          >
            <img 
              src={applyCloudinaryAutoFormat(currentDiagramPage.imageUrl)} 
              alt={t("partsDiagram")}
              className="w-full h-auto"
              data-testid="diagram-image"
            />
            
            {partsList.parts.map(part => {
              if (!part.hotspot || part.diagramPage !== currentDiagramPage.pageNumber) return null;
              const isInCart = getItemQuantity(part.id) > 0;
              return (
                <button
                  key={part.id}
                  className={`absolute flex items-center justify-center rounded-full border-2 transition-all hover:scale-110 ${
                    isInCart 
                      ? 'bg-primary text-primary-foreground border-primary' 
                      : 'bg-background/90 text-foreground border-border hover:border-primary hover:bg-primary/10'
                  }`}
                  style={{
                    left: `${part.hotspot.x}%`,
                    top: `${part.hotspot.y}%`,
                    width: `${Math.max(part.hotspot.width, 24)}px`,
                    height: `${Math.max(part.hotspot.height, 24)}px`,
                    minWidth: '24px',
                    minHeight: '24px',
                    transform: 'translate(-50%, -50%)',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPart(part);
                  }}
                  data-testid={`hotspot-${part.id}`}
                >
                  <span className="text-xs font-bold">{part.partNumber}</span>
                </button>
              );
            })}
          </div>
          
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors flex items-center justify-center">
            <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-background/90 rounded-full p-2">
              <ZoomIn className="h-6 w-6 text-muted-foreground" />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setDiagramZoom(z => Math.max(0.5, z - 0.25))}
              disabled={diagramZoom <= 0.5}
              data-testid="button-zoom-out"
            >
              <ZoomOut className="h-4 w-4" />
            </Button>
            <span className="text-sm text-muted-foreground w-12 text-center">{Math.round(diagramZoom * 100)}%</span>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setDiagramZoom(z => Math.min(2, z + 0.25))}
              disabled={diagramZoom >= 2}
              data-testid="button-zoom-in"
            >
              <ZoomIn className="h-4 w-4" />
            </Button>
          </div>
          
          {partsList.diagramPages.length > 1 && (
            <div className="flex items-center gap-2">
              {partsList.diagramPages.map((page, idx) => (
                <Button
                  key={page.pageNumber}
                  variant={activeDiagramPage === idx ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setActiveDiagramPage(idx)}
                  data-testid={`button-page-${page.pageNumber}`}
                >
                  {t("page")} {page.pageNumber}
                </Button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const PartQuickView = () => {
    if (!selectedPart) return null;
    
    const quantityInCart = getItemQuantity(selectedPart.id);
    const isInCart = quantityInCart > 0;

    return (
      <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-80 bg-background border border-border rounded-lg shadow-lg p-4 z-50" data-testid="part-quick-view">
        <div className="flex items-start gap-3">
          <PartCircleImage part={selectedPart} size="lg" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1">
              <Badge variant="secondary">#{selectedPart.partNumber}</Badge>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 -mr-2 -mt-1"
                onClick={() => setSelectedPart(null)}
                data-testid="button-close-quick-view"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <h4 className="font-medium text-sm leading-tight">{getLocalizedName(selectedPart)}</h4>
            <p className="text-xs text-muted-foreground mt-1">
              {t("defaultQty")}: {selectedPart.defaultQuantity}
              {selectedPart.isOptional && ` • ${t("optional")}`}
            </p>
          </div>
        </div>
        
        <div className="mt-3 flex items-center gap-2">
          {isInCart ? (
            <div className="flex items-center gap-2 w-full">
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9"
                onClick={() => updateQuantity(selectedPart.id, quantityInCart - 1)}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="flex-1 text-center font-medium text-lg">{quantityInCart}</span>
              <Button
                variant="outline"
                size="icon"
                className="h-9 w-9"
                onClick={() => updateQuantity(selectedPart.id, quantityInCart + 1)}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Button
              className="w-full"
              onClick={() => handleAddToCart(selectedPart)}
              data-testid="button-quick-add"
            >
              <Plus className="h-4 w-4 mr-2" />
              {t("addToCart")}
            </Button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <AccordionItem value="parts" data-testid="accordion-parts" className="border-border">
        <AccordionTrigger className="hover:no-underline py-4 text-lg">
          <div className="flex items-center gap-3">
            <Package className="h-5 w-5 text-muted-foreground" />
            <span>{t("replacementParts")}</span>
            {totalItems > 0 && (
              <Badge className="ml-2">{totalItems}</Badge>
            )}
          </div>
        </AccordionTrigger>
        <AccordionContent>
          <div className="pt-2 pb-4 space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="text-sm text-muted-foreground">
                {partsList.name}
              </p>
              <CartSummary />
            </div>

            {/* Exploded Diagram */}
            {partsList.diagramPages.length > 0 && (
              <div>
                <h3 className="font-semibold mb-3 flex items-center gap-2">
                  <Package className="h-4 w-4 text-muted-foreground" />
                  {t("explodedDiagram")}
                </h3>
                <DiagramView />
              </div>
            )}

            {/* Included Parts */}
            <div>
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                {t("includedParts")} ({includedParts.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {includedParts.map(part => (
                  <PartCard key={part.id} part={part} />
                ))}
              </div>
            </div>

            {/* Optional Parts */}
            {optionalParts.length > 0 && (
              <div>
                <h3 className="font-semibold mb-3 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-amber-600" />
                  {t("optionalParts")} ({optionalParts.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {optionalParts.map(part => (
                    <PartCard key={part.id} part={part} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </AccordionContent>
      </AccordionItem>

      {/* Selected Part Quick View */}
      <PartQuickView />

      {/* Full-screen Diagram Modal */}
      <Dialog open={showDiagramModal} onOpenChange={setShowDiagramModal}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              {t("partsDiagram")}
            </DialogTitle>
          </DialogHeader>
          {currentDiagramPage && (
            <div className="relative">
              <img 
                src={applyCloudinaryAutoFormat(currentDiagramPage.imageUrl)} 
                alt={t("partsDiagram")}
                className="w-full h-auto"
              />
              {partsList.parts.map(part => {
                if (!part.hotspot || part.diagramPage !== currentDiagramPage.pageNumber) return null;
                const isInCart = getItemQuantity(part.id) > 0;
                return (
                  <button
                    key={part.id}
                    className={`absolute flex items-center justify-center rounded-full border-2 transition-all hover:scale-110 ${
                      isInCart 
                        ? 'bg-primary text-primary-foreground border-primary' 
                        : 'bg-background/90 text-foreground border-border hover:border-primary hover:bg-primary/10'
                    }`}
                    style={{
                      left: `${part.hotspot.x}%`,
                      top: `${part.hotspot.y}%`,
                      width: '32px',
                      height: '32px',
                      transform: 'translate(-50%, -50%)',
                    }}
                    onClick={() => {
                      setSelectedPart(part);
                      setShowDiagramModal(false);
                    }}
                  >
                    <span className="text-sm font-bold">{part.partNumber}</span>
                  </button>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
