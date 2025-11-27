/**
 * Format field label by removing unit suffixes like "(in.)"
 */
export function formatFieldLabel(label: string): string {
  return label.replace(/\s*\([^)]*\)\s*:?\s*$/g, '');
}

/**
 * Check if a field is a measurement field (contains units like "(in.)")
 */
export function isMeasurementField(label: string): boolean {
  return /\(in\.\)/.test(label);
}

/**
 * Convert decimal inches to fractional notation
 * Examples:
 *   45.25 → "45 1/4"
 *   21 → "21"
 *   3.5 → "3 1/2"
 *   0.75 → "3/4"
 */
export function formatInches(value: string | number): string {
  const num = typeof value === 'string' ? parseFloat(value) : value;
  
  if (isNaN(num)) return String(value);
  
  const wholeNumber = Math.floor(num);
  const decimal = num - wholeNumber;
  
  // Common fractions for inches (mapped by the decimal value rounded to 1/16th)
  const fractions = [
    { decimal: 0, fraction: '' },
    { decimal: 0.0625, fraction: '1/16' },
    { decimal: 0.125, fraction: '1/8' },
    { decimal: 0.1875, fraction: '3/16' },
    { decimal: 0.25, fraction: '1/4' },
    { decimal: 0.3125, fraction: '5/16' },
    { decimal: 0.375, fraction: '3/8' },
    { decimal: 0.4375, fraction: '7/16' },
    { decimal: 0.5, fraction: '1/2' },
    { decimal: 0.5625, fraction: '9/16' },
    { decimal: 0.625, fraction: '5/8' },
    { decimal: 0.6875, fraction: '11/16' },
    { decimal: 0.75, fraction: '3/4' },
    { decimal: 0.8125, fraction: '13/16' },
    { decimal: 0.875, fraction: '7/8' },
    { decimal: 0.9375, fraction: '15/16' },
  ];
  
  // Round to nearest 1/16th
  const roundedDecimal = Math.round(decimal * 16) / 16;
  
  // Find matching fraction
  const match = fractions.find(f => Math.abs(f.decimal - roundedDecimal) < 0.001);
  const fractionStr = match?.fraction || '';
  
  if (roundedDecimal === 0 || !fractionStr) {
    // Whole number only
    return `${wholeNumber}"`;
  } else if (wholeNumber === 0) {
    // Just a fraction
    return `${fractionStr}"`;
  } else {
    // Whole number + fraction
    return `${wholeNumber} ${fractionStr}"`;
  }
}

/**
 * Format specification value based on field type
 */
export function formatSpecValue(label: string, value: string): string {
  if (isMeasurementField(label)) {
    return formatInches(value);
  }
  return value;
}

/**
 * Convert plural document type names to singular form
 * Examples: "Installation Guides" → "Installation Guide", "Technical Drawings" → "Technical Drawing"
 */
export function formatDocumentType(documentType: string): string {
  // Mapping of plural Salsify field names to singular display names
  const pluralToSingular: Record<string, string> = {
    'Installation Guides': 'Installation Guide',
    'Technical Drawings': 'Technical Drawing',
    'Tech Data Sheets': 'Tech Data Sheet',
    'Specification Sheets': 'Specification Sheet',
    'User Manuals': 'User Manual',
    'Quick Start Guides': 'Quick Start Guide',
    'Safety Information': 'Safety Information',
    'Warranty Information': 'Warranty Information',
  };

  return pluralToSingular[documentType] || documentType;
}

/**
 * Optimize Cloudinary image URLs by adding auto format and quality parameters
 * Transforms: https://res.cloudinary.com/.../upload/v... → https://res.cloudinary.com/.../upload/f_auto,q_auto/v...
 * This enables automatic format selection and quality optimization for smaller file sizes
 */
export function optimizeCloudinaryUrl(url: string): string {
  if (!url.includes('cloudinary.com')) {
    return url;
  }
  
  // Replace /upload/ with /upload/f_auto,q_auto/ if not already optimized
  if (url.includes('/upload/f_auto,q_auto/')) {
    return url;
  }
  
  return url.replace('/upload/', '/upload/f_auto,q_auto/');
}
