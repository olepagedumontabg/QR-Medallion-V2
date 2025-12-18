type AnalyticsEventType = 'product_lookup' | 'document_download' | 'warranty_click';

interface TrackEventParams {
  eventType: AnalyticsEventType;
  serialNumber?: string;
  sku?: string;
  brand?: string;
  locale?: string;
  documentType?: string;
  documentName?: string;
}

export async function trackEvent(params: TrackEventParams): Promise<void> {
  try {
    await fetch('/api/analytics/track', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    });
  } catch (error) {
    console.error('Failed to track analytics event:', error);
  }
}

export function trackProductLookup(serialNumber: string, sku: string, brand: string, locale: string): void {
  trackEvent({
    eventType: 'product_lookup',
    serialNumber,
    sku,
    brand,
    locale,
  });
}

export function trackDocumentDownload(sku: string, brand: string, documentType: string, documentName: string, locale: string): void {
  trackEvent({
    eventType: 'document_download',
    sku,
    brand,
    documentType,
    documentName,
    locale,
  });
}

export function trackWarrantyClick(serialNumber: string, sku: string, brand: string): void {
  trackEvent({
    eventType: 'warranty_click',
    serialNumber,
    sku,
    brand,
  });
}
