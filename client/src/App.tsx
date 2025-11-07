import { useState } from 'react';
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import SerialLookup from "@/components/SerialLookup";
import ProductDetail from "@/components/ProductDetail";
import LoadingSkeleton from "@/components/LoadingSkeleton";
import ErrorState from "@/components/ErrorState";
import NotFound from "@/pages/not-found";

//todo: remove mock functionality
const mockProducts: Record<string, any> = {
  'SN-2024-001': {
    id: 'SN-2024-001',
    name: 'Misca 6mm Frameless Shower Door',
    sku: 'SH40-44-CH-CR',
    brand: 'Neptune',
    price: '$1,249.99',
    images: [
      'https://res.cloudinary.com/american-bath-group/image/upload/v1758641502/abg-graphics/original-images/produits-neptune/images/doors/misca/deco/Misca-door-1pc-ch-cr-astley-sh4834-deco.jpg',
      'https://res.cloudinary.com/american-bath-group/image/upload/v1761828581/abg-graphics/original-images/produits-neptune/images/doors/misca/crop/sh40-44/neptune-220538-misca-6mm-sh40-44-ch-cr-crop.jpg',
      'https://res.cloudinary.com/american-bath-group/image/upload/v1761828604/abg-graphics/original-images/produits-neptune/images/doors/misca/zoom/neptune-misca-header-zoom-ch-cl.jpg'
    ],
    description: 'The Misca frameless shower door combines elegant design with superior functionality. Featuring 6mm tempered glass and chrome finish, this door brings a modern, luxurious touch to any bathroom.',
    specifications: [
      { label: 'Door Width', value: '40-44 inches' },
      { label: 'Glass Thickness', value: '6mm tempered' },
      { label: 'Finish', value: 'Chrome' },
      { label: 'Glass Type', value: 'Clear' },
      { label: 'Installation Type', value: 'Frameless' },
      { label: 'Door Style', value: 'Pivot' },
      { label: 'Water Protection', value: 'Yes' },
      { label: 'Height', value: '72 inches' }
    ],
    guides: [
      { name: 'Installation Manual', type: 'PDF', size: '2.8 MB' },
      { name: 'Measurement Guide', type: 'PDF', size: '1.5 MB' },
      { name: 'Care & Maintenance', type: 'PDF', size: '900 KB' }
    ],
    specSheets: [
      { name: 'Technical Specifications', type: 'PDF', size: '1.1 MB' },
      { name: 'Warranty Information', type: 'PDF', size: '650 KB' }
    ],
    features: [
      '6mm Tempered Safety Glass',
      'Frameless Design',
      'Chrome Finish Hardware',
      'Reversible Installation',
      'Easy Clean Glass Coating',
      'Limited Lifetime Warranty'
    ]
  },
  'SN-2024-002': {
    id: 'SN-2024-002',
    name: 'Smart Home Security Camera 4K',
    sku: 'SC-4K-2024',
    brand: 'SecureVision',
    price: '$199.99',
    images: [
      'https://images.unsplash.com/photo-1558002038-1055907df827?w=800&q=80',
      'https://images.unsplash.com/photo-1557324232-b8917d3c3dcb?w=800&q=80'
    ],
    description: '4K Ultra HD security camera with night vision, two-way audio, and smart motion detection. Keep your home safe with crystal-clear video quality.',
    specifications: [
      { label: 'Dimensions', value: '3.5 × 3.5 × 4.2 inches' },
      { label: 'Weight', value: '12 oz (340g)' },
      { label: 'Video Resolution', value: '4K (3840 × 2160)' },
      { label: 'Field of View', value: '130° diagonal' },
      { label: 'Night Vision Range', value: 'Up to 30 feet' },
      { label: 'Connectivity', value: 'Wi-Fi 6 (802.11ax)' },
      { label: 'Storage', value: 'MicroSD up to 256GB' },
      { label: 'Power', value: 'Wired or Battery' }
    ],
    guides: [
      { name: 'Installation Guide', type: 'PDF', size: '3.2 MB' },
      { name: 'Mobile App Setup', type: 'PDF', size: '2.1 MB' },
      { name: 'Network Configuration', type: 'PDF', size: '1.5 MB' }
    ],
    specSheets: [
      { name: 'Technical Specifications', type: 'PDF', size: '1.1 MB' },
      { name: 'Privacy & Security', type: 'PDF', size: '950 KB' }
    ],
    features: [
      'Person Detection',
      'Package Detection',
      'Two-Way Audio',
      'HDR Video',
      'Weather Resistant (IP65)',
      'Cloud & Local Storage'
    ]
  }
};

function HomePage() {
  const [serialNumber, setSerialNumber] = useState<string>('');
  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');

  //todo: remove mock functionality
  const fetchProduct = async (sn: string) => {
    setLoading(true);
    setError('');
    setSerialNumber(sn);
    
    await new Promise(resolve => setTimeout(resolve, 800));
    
    const foundProduct = mockProducts[sn];
    
    if (foundProduct) {
      setProduct(foundProduct);
    } else {
      setError('Product not found. Please check the serial number and try again.');
    }
    
    setLoading(false);
  };

  const handleRetry = () => {
    if (serialNumber) {
      fetchProduct(serialNumber);
    }
  };

  const handleNewSearch = () => {
    setError('');
    setProduct(null);
    setSerialNumber('');
  };

  if (loading) {
    return <LoadingSkeleton />;
  }

  if (error) {
    return (
      <ErrorState 
        message={error}
        onRetry={handleRetry}
        onNewSearch={handleNewSearch}
      />
    );
  }

  if (product) {
    return <ProductDetail product={product} onNewSearch={handleNewSearch} />;
  }

  return <SerialLookup onLookup={fetchProduct} />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomePage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
