import { useEffect } from 'react';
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
    // Use delete to properly remove the properties
    const w = window as unknown as Record<string, unknown>;
    if ('BV' in window) delete w.BV;
    if ('bvCallback' in window) delete w.bvCallback;
    if ('$BV' in window) delete w.$BV;
  } catch (e) {
    // Ignore errors when clearing BV state
  }
}

function triggerBVRescan() {
  try {
    const bv = window.BV as { pixel?: { trackPageView?: () => void } } | undefined;
    if (bv?.pixel?.trackPageView) {
      bv.pixel.trackPageView();
    }
  } catch (e) {
    // Ignore BV rescan errors
  }
}

export function BazaarVoiceLoader() {
  const { locale } = useLocale();
  
  useEffect(() => {
    const bvLocale = getBazaarVoiceLocale(locale);
    const scriptUrl = `${BAZAARVOICE_BASE_URL}/${bvLocale}/bv.js`;
    const scriptId = 'bazaarvoice-script';
    
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    
    const existingScript = document.getElementById(scriptId);
    if (existingScript) {
      const currentSrc = existingScript.getAttribute('src');
      if (currentSrc === scriptUrl) {
        // Same locale, trigger rescan in case containers changed
        setTimeout(triggerBVRescan, 100);
        return;
      }
      try {
        existingScript.remove();
        clearBazaarVoiceState();
      } catch (e) {
        // Ignore cleanup errors
      }
    }
    
    const loadScript = () => {
      try {
        const script = document.createElement('script');
        script.id = scriptId;
        script.src = scriptUrl;
        script.async = true;
        script.onload = () => {
          // After script loads, trigger page view to rescan containers
          setTimeout(triggerBVRescan, 200);
        };
        document.head.appendChild(script);
      } catch (e) {
        // Ignore script loading errors
      }
    };
    
    timeoutId = setTimeout(loadScript, 150);
    
    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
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
