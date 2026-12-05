/**
 * Optimizes Cloudinary image URLs by injecting f_auto,q_auto (and optional width)
 * right after `/upload/`. Strictly leaves local `/...` and non-Cloudinary URLs untouched.
 */
export function optimizeCloudinaryUrl(url, width) {
  if (
    typeof url !== 'string' ||
    !url.includes('res.cloudinary.com') ||
    !url.includes('/upload/')
  ) {
    return url;
  }

  const [prefix, rest] = url.split('/upload/');
  if (!rest) return url;

  const firstSegment = rest.split('/')[0] || '';
  if (firstSegment.includes('f_auto') || firstSegment.includes('q_auto')) {
    return url;
  }

  const transforms = width ? `f_auto,q_auto,w_${width}` : 'f_auto,q_auto';
  return `${prefix}/upload/${transforms}/${rest}`;
}
