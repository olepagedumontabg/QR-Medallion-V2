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
  const [hasReviews, setHasReviews] = useState<boolean | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (!productId || !containerRef.current) return;
    
    // Watch for BazaarVoice to inject content and check for review count
    const checkReviewCount = () => {
      if (!containerRef.current) return;
      
      // Look for the review count in the injected content
      // BazaarVoice shows "(0)" when there are no reviews
      const content = containerRef.current.textContent || '';
      const zeroReviewsMatch = content.match(/\(0\)/);
      
      if (zeroReviewsMatch) {
        setHasReviews(false);
      } else if (containerRef.current.querySelector('.bv_main_container')) {
        // Content loaded and has reviews
        setHasReviews(true);
      }
    };
    
    const observer = new MutationObserver(() => {
      checkReviewCount();
    });
    
    observer.observe(containerRef.current, { 
      childList: true, 
      subtree: true,
      characterData: true
    });
    
    // Fallback: check periodically for a short time
    const checkInterval = setInterval(checkReviewCount, 200);
    const timeout = setTimeout(() => {
      clearInterval(checkInterval);
      observer.disconnect();
      // If still unknown, hide it (assume no reviews)
      if (hasReviews === null) {
        setHasReviews(false);
      }
    }, 5000);
    
    return () => {
      observer.disconnect();
      clearInterval(checkInterval);
      clearTimeout(timeout);
    };
  }, [productId, hasReviews]);
  
  if (!productId) return null;
  
  // Hide the component entirely if there are no reviews
  if (hasReviews === false) {
    return null;
  }
  
  return (
    <div 
      ref={containerRef}
      data-bv-show="rating_summary" 
      data-bv-product-id={productId}
      data-testid="bv-rating-summary"
      className={`transition-opacity duration-300 ${hasReviews === true ? 'opacity-100' : 'opacity-0'}`}
    />
  );
}

interface ReviewsProps {
  productId: string | null | undefined;
}

export function BazaarVoiceReviews({ productId }: ReviewsProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasReviews, setHasReviews] = useState<boolean | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (!productId || !containerRef.current) return;
    
    const checkContent = () => {
      if (!containerRef.current) return;
      
      // Check if BazaarVoice has loaded
      const hasMainContainer = containerRef.current.querySelector('.bv_main_container');
      const isReady = containerRef.current.getAttribute('data-bv-ready') === 'true';
      
      if (hasMainContainer || isReady) {
        setIsLoaded(true);
        
        // Check for review count - look for "(0)" indicating no reviews
        const content = containerRef.current.textContent || '';
        const zeroReviewsMatch = content.match(/\(0\)/);
        setHasReviews(!zeroReviewsMatch);
      }
    };
    
    // Watch for BazaarVoice to inject content
    const observer = new MutationObserver(() => {
      checkContent();
    });
    
    observer.observe(containerRef.current, { 
      childList: true, 
      subtree: true 
    });
    
    // Also check periodically
    const checkInterval = setInterval(checkContent, 200);
    
    // Cleanup after 10 seconds to prevent infinite polling
    const timeout = setTimeout(() => {
      clearInterval(checkInterval);
      observer.disconnect();
      // If still not loaded, show content anyway
      setIsLoaded(true);
    }, 10000);
    
    return () => {
      observer.disconnect();
      clearInterval(checkInterval);
      clearTimeout(timeout);
    };
  }, [productId]);
  
  if (!productId) return null;
  
  // CSS to hide the redundant "Reviews" header and empty stars when no reviews
  const noReviewsStyles = hasReviews === false ? `
    .bv-reviews-container .bv-section-summary,
    .bv-reviews-container .bv-header,
    .bv-reviews-container .bv-rating-stars-container,
    .bv-reviews-container .bv-reviews-header {
      display: none !important;
    }
  ` : '';
  
  return (
    <div className="relative min-h-[100px] transition-all duration-300 ease-in-out">
      {noReviewsStyles && <style>{noReviewsStyles}</style>}
      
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
        className={`bv-reviews-container transition-opacity duration-500 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
}
