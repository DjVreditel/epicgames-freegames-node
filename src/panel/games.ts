import { FREE_GAMES_PROMOTIONS_ENDPOINT } from '../common/constants.ts';

import type { KeyImage, Mapping } from '../interfaces/promotions-response.ts';

export interface FreeGame {
  title: string;
  image?: string;
  url: string;
  startsAt?: string;
  endsAt?: string;
  upcoming: boolean;
}

interface OfferWindow {
  startDate: string;
  endDate: string;
  discountSetting: { discountPercentage: number };
}

interface PromotionGroup {
  promotionalOffers: OfferWindow[];
}

interface PromotionElement {
  title: string;
  productSlug?: string | null;
  keyImages?: KeyImage[];
  catalogNs?: { mappings?: Mapping[] | null };
  promotions?: {
    promotionalOffers?: PromotionGroup[];
    upcomingPromotionalOffers?: PromotionGroup[];
  } | null;
}

interface PromotionsBody {
  data?: { Catalog?: { searchStore?: { elements?: PromotionElement[] } } };
}

const CACHE_MS = 10 * 60 * 1000;
const IMAGE_TYPES = ['OfferImageWide', 'DieselStoreFrontWide', 'Thumbnail'];
let cache: { at: number; country: string; games: FreeGame[] } | undefined;

const freeWindow = (groups: PromotionGroup[] | undefined): OfferWindow | undefined =>
  groups
    ?.flatMap((group) => group.promotionalOffers)
    .find((offer) => offer.discountSetting.discountPercentage === 0);

function toGame(element: PromotionElement): FreeGame | undefined {
  const current = freeWindow(element.promotions?.promotionalOffers);
  const window = current ?? freeWindow(element.promotions?.upcomingPromotionalOffers);
  if (!window) return undefined;
  const slug =
    element.catalogNs?.mappings?.find((mapping) => mapping.pageType === 'productHome')?.pageSlug ??
    element.productSlug;
  const image = IMAGE_TYPES.map(
    (type) => element.keyImages?.find((keyImage) => keyImage.type === type)?.url,
  ).find(Boolean);
  return {
    title: element.title,
    image,
    url:
      slug && /^[\w-]+$/.test(slug)
        ? `https://store.epicgames.com/ru/p/${slug}`
        : 'https://store.epicgames.com/ru/free-games',
    startsAt: window.startDate,
    endsAt: window.endDate,
    upcoming: !current,
  };
}

export async function freeGames(country: string): Promise<FreeGame[]> {
  if (cache?.country === country && Date.now() - cache.at < CACHE_MS) return cache.games;
  const url = new URL(FREE_GAMES_PROMOTIONS_ENDPOINT);
  url.search = new URLSearchParams({ locale: 'ru', country, allowCountries: country }).toString();
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Epic promotions answered ${response.status.toFixed(0)}`);
  const body = (await response.json()) as PromotionsBody;
  const games = (body.data?.Catalog?.searchStore?.elements ?? []).flatMap((element) => {
    const game = toGame(element);
    return game ? [game] : [];
  });
  cache = { at: Date.now(), country, games };
  return games;
}
