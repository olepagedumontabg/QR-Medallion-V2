import { useEffect, useRef } from 'react';
import { useLocale } from '@/hooks/use-locale';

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

declare global {
  interface Window {
    BV?: unknown;
    bvCallback?: unknown;
    $BV?: unknown;
  }
}

function clearBazaarVoiceState() {
  try {
    const w = window as unknown as Record<string, unknown>;
    if ('BV' in window) delete w.BV;
    if ('bvCallback' in window) delete w.bvCallback;
    if ('$BV' in window) delete w.$BV;
  } catch (e) {
    // Ignore errors
  }
}

export function BazaarVoiceLoader() {
  const { locale } = useLocale();
  const lastLoadedLocaleRef = useRef<string | null>(null);
  const pendingLocaleRef = useRef<string | null>(null);
  
  useEffect(() => {
    const bvLocale = getBazaarVoiceLocale(locale);
    const scriptId = 'bazaarvoice-script';
    
    // Track desired locale for in-flight handling
    pendingLocaleRef.current = bvLocale;
    
    // If same locale already loaded, skip
    if (lastLoadedLocaleRef.current === bvLocale) {
      return;
    }
    
    // Remove existing script and clear state
    const existingScript = document.getElementById(scriptId);
    if (existingScript) {
      existingScript.remove();
      clearBazaarVoiceState();
    }
    
    // Clear container content to force fresh render
    document.querySelectorAll('[data-bv-show]').forEach(container => {
      container.innerHTML = '';
    });
    
    // Load new script after brief delay for DOM to settle
    const loadTimer = setTimeout(() => {
      // Check if locale changed while waiting
      if (pendingLocaleRef.current !== bvLocale) {
        return; // Abort, newer locale requested
      }
      
      const scriptUrl = `${BAZAARVOICE_BASE_URL}/${bvLocale}/bv.js`;
      
      try {
        const script = document.createElement('script');
        script.id = scriptId;
        script.src = scriptUrl;
        script.async = true;
        script.onload = () => {
          // Only update if this is still the desired locale
          if (pendingLocaleRef.current === bvLocale) {
            lastLoadedLocaleRef.current = bvLocale;
          }
        };
        document.head.appendChild(script);
      } catch (e) {
        // Ignore script loading errors
      }
    }, 350);
    
    return () => {
      clearTimeout(loadTimer);
    };
  }, [locale]);
  
  return null;
}

interface RatingSummaryProps {
  productId: string | null | undefined;
}

export function BazaarVoiceRatingSummary({ productId }: RatingSummaryProps) {
  const { locale } = useLocale();
  
  if (!productId) return null;
  
  return (
    <div 
      key={`bv-rating-${productId}-${locale}`}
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
  const { locale } = useLocale();
  
  if (!productId) return null;
  
  return (
    <div 
      key={`bv-reviews-${productId}-${locale}`}
      data-bv-show="reviews" 
      data-bv-product-id={productId}
      data-testid="bv-reviews"
    />
  );
}
