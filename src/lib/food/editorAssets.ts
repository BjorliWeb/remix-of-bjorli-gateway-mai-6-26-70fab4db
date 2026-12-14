import pizza from '@/assets/photos/bank/04-servering/bjorli-fjellkafe-homemade-neapolitan-pizza.webp';
import guest from '@/assets/photos/bank/04-servering/bjorli-fjellkafe-guest-enjoying-pizza.webp';
import dining from '@/assets/photos/bank/04-servering/bjorli-fjellkafe-pizza-dining-experience.webp';
import lounge from '@/assets/photos/bank/04-servering/bjorli-fjellkafe-lounge-fireplace.webp';
import slopes from '@/assets/photos/bank/04-servering/bjorli-winter-fjellkafe-ski-slopes.webp';
import cafe from '@/assets/photos/bank/04-servering/bjorli-fjellkafe-cafe-interior-lanterns.webp';
import heiskroa from '@/assets/photos/bank/04-servering/bjorli-winter-heiskroa-sunny-afterski-terrace.webp';
import fjellbua from '@/assets/photos/bank/04-servering/bjorli-winter-fjellbua-fjellheisen-boarding.webp';

import type { FoodImage } from './types';
import { FJELLKAFE_MENU_PREVIEW } from '@/lib/fjellkafe/fjellkafeCopy';

export const EDITOR_FOOD_ASSETS: Record<string, string> = { pizza, guest, dining, lounge, slopes, cafe, heiskroa, fjellbua, menu: FJELLKAFE_MENU_PREVIEW };

/** The Fjellkafe menu cover is a thumbnail of the PDF, not a gallery photo. */
export const isMenuPreviewImage = (image: FoodImage) => image.id === 'menu';

/** Slots with a fixed place and an original photo on the public page. */
export const isFixedSlotImage = (image: FoodImage) => !isMenuPreviewImage(image) && image.id in EDITOR_FOOD_ASSETS;

/** First real photo for overview cards; never the menu cover. */
export function representativeImage(images: FoodImage[], signedDrafts: Record<string, string>): string | null {
  const first = images.find((image) => !isMenuPreviewImage(image) && !image.hidden);
  return first ? editorFoodImage(first.source, signedDrafts) : null;
}

export function editorFoodImage(source: string, signedDrafts: Record<string, string>): string | null {
  if (source.startsWith('builtin:')) return EDITOR_FOOD_ASSETS[source.slice(8)] ?? null;
  if (source.startsWith('draft:')) return signedDrafts[source] ?? null;
  if (source.startsWith('food-public:')) return `/generated/food/${source.slice(12)}`;
  return source.startsWith('/') || source.startsWith('https://') ? source : null;
}
