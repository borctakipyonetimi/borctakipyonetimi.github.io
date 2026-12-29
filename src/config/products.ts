/**
 * Google Play Billing Product IDs and Configuration for Bütçem Pro
 * 
 * Bu dosya Google Play Console üzerinden tanımlanan In-App Purchase ve Abonelik
 * ürün kimliklerini merkezi olarak yönetir.
 */

import { getStoredAppLanguage, type SupportedLanguage } from "../utils/i18nFormat";

export interface PlayProductConfig {
  id: string;
  type: 'subscription' | 'inapp';
  title: string;
  description: string;
  priceDisplay: string;
  period?: 'monthly' | 'yearly' | 'lifetime';
}

export const PLAY_STORE_PRODUCTS: PlayProductConfig[] = [
  {
    id: 'butcempro_monthly',
    type: 'subscription',
    title: 'Aylık Premium',
    description: 'Her ay otomatik yenilenen tam yetkili premium erişim.',
    priceDisplay: '₺39.99 / ay',
    period: 'monthly'
  },
  {
    id: 'butcempro_yearly',
    type: 'subscription',
    title: 'Yıllık Premium (En Popüler)',
    description: 'Yıllık ödemede %31 indirimli tam yetkili premium erişim.',
    priceDisplay: '₺329.99 / yıl',
    period: 'yearly'
  },
  {
    id: 'butcempro_lifetime',
    type: 'inapp',
    title: 'Ömür Boyu Sınırsız Lisans',
    description: 'Tek seferlik ödemede %48 indirimli ömür boyu tüm pro özellikler.',
    priceDisplay: '₺499.99',
    period: 'lifetime'
  }
];

export const PLAY_STORE_PRODUCTS_EN: PlayProductConfig[] = [
  {
    id: 'butcempro_monthly',
    type: 'subscription',
    title: 'Monthly Premium',
    description: 'Full premium access renewing automatically every month.',
    priceDisplay: '₺39.99 / mo',
    period: 'monthly'
  },
  {
    id: 'butcempro_yearly',
    type: 'subscription',
    title: 'Yearly Premium (Most Popular)',
    description: 'Full premium access with 31% off when billed yearly.',
    priceDisplay: '₺329.99 / yr',
    period: 'yearly'
  },
  {
    id: 'butcempro_lifetime',
    type: 'inapp',
    title: 'Lifetime Unlimited License',
    description: 'One-time payment with 48% off for lifetime access to all Pro features.',
    priceDisplay: '₺499.99',
    period: 'lifetime'
  }
];

export function getLocalizedPlayStoreProducts(lang?: SupportedLanguage): PlayProductConfig[] {
  return (lang || getStoredAppLanguage()) === 'en' ? PLAY_STORE_PRODUCTS_EN : PLAY_STORE_PRODUCTS;
}

export const PRODUCT_IDS = {
  MONTHLY: 'butcempro_monthly',
  YEARLY: 'butcempro_yearly',
  LIFETIME: 'butcempro_lifetime'
};
