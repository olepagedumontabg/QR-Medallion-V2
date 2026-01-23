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
  delete window.BV;
  delete window.bvCallback;
  delete window.$BV;
  
  const bvContainers = document.querySelectorAll('[data-bv-show]');
  bvContainers.forEach((container) => {
    container.removeAttribute('data-bv-ready');
    const bvContent = container.querySelector('.bv_main_container');
    if (bvContent) {
      bvContent.remove();
    }
  });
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
      clearBazaarVoiceState();
    }
    
    const loadScript = () => {
      const script = document.createElement('script');
      script.id = scriptId;
      script.src = scriptUrl;
      script.async = true;
      document.head.appendChild(script);
    };
    
    setTimeout(loadScript, 100);
    
    return () => {
      const scriptToRemove = document.getElementById(scriptId);
      if (scriptToRemove) {
        scriptToRemove.remove();
      }
      clearBazaarVoiceState();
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
