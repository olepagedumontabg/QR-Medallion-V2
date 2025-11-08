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
import AdminPage from "@/pages/admin";
import ProductPage from "@/pages/product";
import NotFound from "@/pages/not-found";

function HomePage() {
  const [serialNumber, setSerialNumber] = useState<string>('');
  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');

  const fetchProduct = async (sn: string) => {
    setLoading(true);
    setError('');
    setSerialNumber(sn);
    
    try {
      const response = await fetch(`/api/products/${encodeURIComponent(sn)}`);
      
      if (!response.ok) {
        if (response.status === 404) {
          setError('Product not found. Please check the serial number and try again.');
        } else {
          setError('An error occurred while looking up the product. Please try again.');
        }
        setProduct(null);
      } else {
        const data = await response.json();
        setProduct(data);
      }
    } catch (err) {
      setError('Unable to connect to the server. Please check your connection and try again.');
      setProduct(null);
    } finally {
      setLoading(false);
    }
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
      <Route path="/admin" component={AdminPage} />
      <Route path="/:serialNumber" component={ProductPage} />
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
