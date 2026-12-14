import { createContext, useContext, type ReactNode } from 'react';
import type { Locale } from '@/i18n/locales/types';
import type { FoodSnapshot } from './types';

export interface FoodPreviewValue { snapshot: FoodSnapshot; locale: Locale; date: string }
const Context = createContext<FoodPreviewValue | null>(null);
export const FoodPreviewProvider = ({ value, children }: { value: FoodPreviewValue; children: ReactNode }) =>
  <Context.Provider value={value}>{children}</Context.Provider>;
export const useFoodPreview = () => useContext(Context);
