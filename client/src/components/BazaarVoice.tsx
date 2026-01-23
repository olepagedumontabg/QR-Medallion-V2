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
    window.BV = undefined;
    window.bvCallback = undefined;
    window.$BV = undefined;
  } catch (e) {
    // Ignore errors when clearing BV state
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
          // Give BV time to initialize after script loads, then trigger render
          setTimeout(() => {
            triggerBazaarVoiceRender();
          }, 100);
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
      try {
        const scriptToRemove = document.getElementById(scriptId);
        if (scriptToRemove) {
          scriptToRemove.remove();
        }
        clearBazaarVoiceState();
      } catch (e) {
        // Ignore cleanup errors
      }
    };
  }, [locale]);
  
  return null;
}

function triggerBazaarVoiceRender() {
  try {
    if (window.$BV && typeof window.$BV === 'object') {
      const bv = window.$BV as { ui?: (module: string, action: string) => void };
      if (bv.ui) {
        bv.ui('rr', 'show_reviews');
      }
    }
  } catch (e) {
    // Ignore BV render errors
  }
}

interface RatingSummaryProps {
  productId: string | null | undefined;
}

export function BazaarVoiceRatingSummary({ productId }: RatingSummaryProps) {
  const { locale } = useLocale();
  
  useEffect(() => {
    const timer = setTimeout(triggerBazaarVoiceRender, 200);
    return () => clearTimeout(timer);
  }, [productId, locale]);
  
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
  
  useEffect(() => {
    const timer = setTimeout(triggerBazaarVoiceRender, 200);
    return () => clearTimeout(timer);
  }, [productId, locale]);
  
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
