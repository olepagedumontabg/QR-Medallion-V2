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

        // Multiple ways to detect no reviews:
        // 1. Look for "(0)" indicating zero reviews
        // 2. Look for "0 Reviews" text
        // 3. Check if there's a bv-content-list with no items
        const content = containerRef.current.textContent || '';
        const zeroReviewsMatch = content.match(/\(0\)|0\s*Reviews?|No\s*Reviews?/i);
        const hasReviewItems = containerRef.current.querySelector('.bv-content-item, .bv-review');
        
        setHasReviews(!zeroReviewsMatch && !!hasReviewItems);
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

  // CSS to hide everything except the "Write a Review" / "Be the first to review" button when no reviews
  // This targets common BazaarVoice class patterns
  const noReviewsStyles = hasReviews === false ? `
    .bv-reviews-container .bv-section-summary,
    .bv-reviews-container .bv-header,
    .bv-reviews-container .bv-rating-stars-container,
    .bv-reviews-container .bv-reviews-header,
    .bv-reviews-container .bv-content-list-container,
    .bv-reviews-container .bv-content-pagination,
    .bv-reviews-container .bv-content-top-stats,
    .bv-reviews-container .bv-histogram,
    .bv-reviews-container .bv-secondary-rating-summary,
    .bv-reviews-container .bv-content-search,
    .bv-reviews-container .bv-content-filter,
    .bv-reviews-container .bv-content-sort,
    .bv-reviews-container .bv-cleanslate > *:not(.bv-write-review-container):not(.bv-submission):not([class*="write"]):not([class*="Write"]):not([class*="first"]):not([class*="First"]) {
      display: none !important;
    }
    .bv-reviews-container .bv-write-review-container,
    .bv-reviews-container .bv-submission,
    .bv-reviews-container [class*="write-review"],
    .bv-reviews-container [class*="WriteReview"],
    .bv-reviews-container .bv-action-bar {
      display: block !important;
    }
  ` : '';

  return (
    <div className={`relative transition-all duration-300 ease-in-out ${hasReviews === false ? 'min-h-[60px]' : 'min-h-[100px]'}`}>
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
