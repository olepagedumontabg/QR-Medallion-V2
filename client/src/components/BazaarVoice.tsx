import { useEffect, useState, useRef } from 'react';
import { useLocale } from '@/hooks/use-locale';
import { Loader2 } from 'lucide-react';

const BAZAARVOICE_BASE_URL = 'https://apps.bazaarvoice.com/deployments/americanbathgroup/maax/production';

function getBazaarVoiceLocale(locale: string): string {
  switch (locale) {
    case 'fr-CA':
      return 'fr_CA';
    case 'en-CA':
    case 'en-US':
    default:
      return 'en_US';
  }
}

export function BazaarVoiceLoader() {
  const { locale } = useLocale();
  
  useEffect(() => {
    const bvLocale = getBazaarVoiceLocale(locale);
    const scriptUrl = `${BAZAARVOICE_BASE_URL}/${bvLocale}/bv.js`;
    const scriptId = 'bazaarvoice-script';
    
    const existingScript = document.getElementById(scriptId);
    if (existingScript) {
      const currentSrc = existingScript.getAttribute('src');
      if (currentSrc === scriptUrl) {
        return;
      }
      existingScript.remove();
    }
    
    const script = document.createElement('script');
    script.id = scriptId;
    script.src = scriptUrl;
    script.async = true;
    document.head.appendChild(script);
    
    return () => {
      const scriptToRemove = document.getElementById(scriptId);
      if (scriptToRemove) {
        scriptToRemove.remove();
      }
    };
  }, [locale]);
  
  return null;
}

interface RatingSummaryProps {
  productId: string | null | undefined;
}

export function BazaarVoiceRatingSummary({ productId }: RatingSummaryProps) {
  if (!productId) return null;
  
  return (
    <div 
      data-bv-show="rating_summary" 
      data-bv-product-id={productId}
      data-testid="bv-rating-summary"
    />
  );
}

interface ReviewsProps {
  productId: string | null | undefined;
}

export function BazaarVoiceReviews({ productId }: ReviewsProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (!productId || !containerRef.current) return;
    
    // Watch for BazaarVoice to inject content
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
          // BazaarVoice has injected content
          setIsLoaded(true);
          observer.disconnect();
          break;
        }
      }
    });
    
    observer.observe(containerRef.current, { 
      childList: true, 
      subtree: true 
    });
    
    // Also check if data-bv-ready is set
    const checkReady = setInterval(() => {
      if (containerRef.current?.getAttribute('data-bv-ready') === 'true') {
        setIsLoaded(true);
        clearInterval(checkReady);
      }
    }, 100);
    
    // Cleanup after 10 seconds to prevent infinite polling
    const timeout = setTimeout(() => {
      clearInterval(checkReady);
      observer.disconnect();
      // If still not loaded, hide the loading state anyway
      setIsLoaded(true);
    }, 10000);
    
    return () => {
      observer.disconnect();
      clearInterval(checkReady);
      clearTimeout(timeout);
    };
  }, [productId]);
  
  if (!productId) return null;
  
  return (
    <div className="relative min-h-[200px] transition-all duration-300 ease-in-out">
      {/* Loading state */}
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/50">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}
      
      {/* BazaarVoice container */}
      <div 
        ref={containerRef}
        data-bv-show="reviews" 
        data-bv-product-id={productId}
        data-testid="bv-reviews"
        className={`transition-opacity duration-500 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
}
