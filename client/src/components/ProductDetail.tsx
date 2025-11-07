import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import ImageGallery from './ImageGallery';
import SpecificationsTable from './SpecificationsTable';
import FeaturesList from './FeaturesList';
import DownloadSection from './DownloadSection';

interface ProductData {
  id: string;
  name: string;
  sku: string;
  brand: string;
  price?: string;
  images: string[];
  description: string;
  specifications: Array<{ label: string; value: string }>;
  features: string[];
  guides: Array<{ name: string; type: string; size: string }>;
  specSheets: Array<{ name: string; type: string; size: string }>;
}

interface ProductDetailProps {
  product: ProductData;
  onNewSearch: () => void;
}

export default function ProductDetail({ product, onNewSearch }: ProductDetailProps) {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
        <Button
          variant="ghost"
          onClick={onNewSearch}
          data-testid="button-back"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          New Search
        </Button>

        <div className="grid lg:grid-cols-2 gap-8">
          <ImageGallery images={product.images} alt={product.name} />

          <div className="space-y-6">
            <div className="space-y-3">
              <Badge variant="secondary" data-testid="badge-brand">
                {product.brand}
              </Badge>
              <h1 className="text-3xl font-bold tracking-tight" data-testid="text-product-name">
                {product.name}
              </h1>
              <p className="text-sm text-muted-foreground" data-testid="text-sku">
                SKU: {product.sku}
              </p>
              {product.price && (
                <p className="text-2xl font-bold text-primary" data-testid="text-price">
                  {product.price}
                </p>
              )}
            </div>

            <p className="text-base leading-relaxed text-muted-foreground" data-testid="text-description">
              {product.description}
            </p>

            <div className="space-y-4">
              <h2 className="text-xl font-semibold" data-testid="text-specs-title">
                Specifications
              </h2>
              <SpecificationsTable specifications={product.specifications} />
            </div>

            {product.features && product.features.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-xl font-semibold" data-testid="text-features-title">
                  Features
                </h2>
                <FeaturesList features={product.features} />
              </div>
            )}
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-8 pt-8 border-t">
          {product.guides && product.guides.length > 0 && (
            <DownloadSection title="Installation Guides" files={product.guides} />
          )}

          {product.specSheets && product.specSheets.length > 0 && (
            <DownloadSection title="Spec Sheets" files={product.specSheets} />
          )}
        </div>
      </div>
    </div>
  );
}
