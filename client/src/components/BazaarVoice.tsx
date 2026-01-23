import { useEffect } from 'react';
import { useLocale } from '@/hooks/use-locale';

const BAZAARVOICE_BASE_URL = 'https://apps.bazaarvoice.com/deployments/americanbathgroup/maax/production';
const SCRIPT_ID = 'bazaarvoice-script';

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

function triggerBVRescan() {
  try {
    const bv = window.BV as { pixel?: { trackPageView?: () => void } } | undefined;
    if (bv?.pixel?.trackPageView) {
      bv.pixel.trackPageView();
    }
  } catch (e) {
    // Ignore errors
  }
}

function loadBazaarVoiceScript(scriptUrl: string, onLoad?: () => void) {
  const script = document.createElement('script');
  script.id = SCRIPT_ID;
  script.src = scriptUrl;
  script.async = true;
  if (onLoad) {
    script.onload = onLoad;
  }
  document.head.appendChild(script);
}

export function BazaarVoiceLoader() {
  const { locale } = useLocale();
  
  useEffect(() => {
    const bvLocale = getBazaarVoiceLocale(locale);
    const scriptUrl = `${BAZAARVOICE_BASE_URL}/${bvLocale}/bv.js`;
    
    const existingScript = document.getElementById(SCRIPT_ID);
    
    if (existingScript) {
      const currentSrc = existingScript.getAttribute('src');
      // Same script URL - already loaded, trigger rescan for new containers
      if (currentSrc === scriptUrl) {
        setTimeout(triggerBVRescan, 100);
        return;
      }
      // Different script URL - need to switch
      existingScript.remove();
      clearBazaarVoiceState();
    }
    
    // Wait for containers to be in DOM, then load script
    const timer = setTimeout(() => {
      // Double-check no script exists (in case of race condition)
      if (!document.getElementById(SCRIPT_ID)) {
        loadBazaarVoiceScript(scriptUrl, () => {
          // After script loads, trigger rescan to find containers
          setTimeout(triggerBVRescan, 100);
        });
      }
    }, 200);
    
    return () => clearTimeout(timer);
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
