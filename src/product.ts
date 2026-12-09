import { generateCheckoutUrl } from './purchase.ts';

import type { OfferInfo, ProductsLink } from './interfaces/types.ts';

export const generateProductUrls = (offers: OfferInfo[]): ProductsLink[] =>
  offers.map((offer) => ({
    title: offer.productName,
    url: offer.productSlug
      ? `https://store.epicgames.com/en-US/p/${offer.productSlug}`
      : `https://store.epicgames.com/en-US/free-games`,
    imageUrl: offer.imageUrl,
    freeUntil: offer.freeUntil,
    checkoutUrl: generateCheckoutUrl([offer]),
  }));
