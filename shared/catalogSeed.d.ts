import type { FaqItem, ProductItem, SalonConfig, ServiceItem } from '../src/types';

export const DEFAULT_SALON_CONFIG: SalonConfig;
export const INITIAL_SERVICES: ServiceItem[];
export const INITIAL_PRODUCTS: ProductItem[];
export const FAQ_ITEMS: FaqItem[];
export const CATEGORY_META: { key: string; label: string; shortLabel: string }[];
export const CONCERN_RECOMMENDATIONS: {
  key: string;
  label: string;
  summary: string;
  serviceId: string;
  productId: string;
}[];
export const TIME_SLOTS: string[];
