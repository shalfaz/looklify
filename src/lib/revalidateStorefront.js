import { revalidateTag, revalidatePath } from 'next/cache';

export const STOREFRONT_CACHE_TAG = 'looklify-storefront';

/**
 * Revalidates all cached storefront data whenever an admin creates, updates,
 * or deletes products, categories, brands, sliders, or blogs.
 */
export function revalidateStorefront() {
  try {
    revalidateTag(STOREFRONT_CACHE_TAG, 'max');
    revalidateTag('homepage', 'max');
    revalidatePath('/');
  } catch (error) {
    console.error('Storefront revalidation warning:', error);
  }
}
