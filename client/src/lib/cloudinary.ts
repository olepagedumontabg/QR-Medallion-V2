/**
 * Cloudinary URL transformation utilities
 */

/**
 * Applies Cloudinary f_auto and q_auto transformations to image URLs for optimized delivery.
 * - f_auto automatically selects the best image format (WebP, AVIF, etc.) based on the browser.
 * - q_auto automatically selects the optimal quality based on the browser and network conditions.
 * Only applies to Cloudinary URLs - other URLs are returned unchanged.
 * 
 * @param url - The original image URL
 * @returns The URL with f_auto,q_auto transformations applied (if Cloudinary URL)
 */
export function applyCloudinaryAutoFormat(url: string): string {
  if (!url) return url;
  
  // Check if it's a Cloudinary URL
  // Patterns: res.cloudinary.com or cloudinary URLs with /image/upload/
  const cloudinaryPattern = /^(https?:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload)(\/?)(.*)$/;
  const match = url.match(cloudinaryPattern);
  
  if (match) {
    const baseUrl = match[1];
    const rest = match[3];
    
    // Check if f_auto or q_auto are already applied to avoid duplication
    if (rest.includes('f_auto') || rest.includes('q_auto')) {
      return url;
    }
    
    // Insert f_auto,q_auto after /upload/
    // If there are existing transformations (starts with a letter/parameter), add them before existing ones
    // If it's just the file path, add f_auto,q_auto/ prefix
    if (rest.startsWith('v') && /^v\d+\//.test(rest)) {
      // Has version number like v1234567890/path
      return `${baseUrl}/f_auto,q_auto/${rest}`;
    } else if (rest.match(/^[a-z]_/)) {
      // Has existing transformations like w_500,h_300/path
      return `${baseUrl}/f_auto,q_auto,${rest}`;
    } else {
      // Just the path
      return `${baseUrl}/f_auto,q_auto/${rest}`;
    }
  }
  
  return url;
}
