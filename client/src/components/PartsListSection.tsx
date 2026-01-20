import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Package, Plus, Minus, ShoppingCart, Check, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { usePartsCart } from '@/hooks/use-parts-cart';
import { useLocale, useTranslation } from '@/hooks/use-locale';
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

interface PartsListData {
  id: number;
  sku: string;
  brand: string;
  name: string;
  diagramPages: Array<{ pageNumber: number; imageUrl: string }>;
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

  const PartCard = ({ part }: { part: Part }) => {
    const quantityInCart = getItemQuantity(part.id);
    const isInCart = quantityInCart > 0;

    return (
      <Card 
        className={`overflow-hidden transition-all hover-elevate ${isInCart ? 'ring-2 ring-primary' : ''}`}
        data-testid={`part-card-${part.id}`}
      >
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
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

  return (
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
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {partsList.name}
            </p>
            <CartSummary />
          </div>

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
  );
}
