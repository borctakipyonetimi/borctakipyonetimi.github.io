/**
 * Bütçem Pro - Google Play Ödeme Yöntemleri
 */

import { getStoredAppLanguage, type SupportedLanguage } from "../utils/i18nFormat";

export interface PaymentMethodOption {
  id: string;
  name: string;
  type: string;
  icon: string;
  details?: string;
  badge?: string;
}

export const DEFAULT_PAYMENT_METHODS: PaymentMethodOption[] = [
  {
    id: "gplay_balance",
    name: "Google Play Bakiyesi",
    type: "Google Play Hesabı",
    icon: "✨",
    badge: "Önerilen"
  },
  {
    id: "credit_card",
    name: "Kredi / Banka Kartı",
    type: "Kart bilgilerinizi girin • 3D Secure",
    icon: "💳",
    badge: "3D Secure"
  },
  {
    id: "mobil_odeme",
    name: "Mobil Ödeme (Faturaya Yansıt)",
    type: "Turkcell / Vodafone / Türk Telekom",
    icon: "📱",
    badge: "Operatör"
  }
];

export const DEFAULT_PAYMENT_METHODS_EN: PaymentMethodOption[] = [
  {
    id: "gplay_balance",
    name: "Google Play Balance",
    type: "Google Play Account",
    icon: "✨",
    badge: "Recommended"
  },
  {
    id: "credit_card",
    name: "Credit / Debit Card",
    type: "Enter your card details • 3D Secure",
    icon: "💳",
    badge: "3D Secure"
  },
  {
    id: "mobil_odeme",
    name: "Mobile Carrier Billing",
    type: "Turkcell / Vodafone / Türk Telekom",
    icon: "📱",
    badge: "Carrier"
  }
];

export function getLocalizedPaymentMethods(lang?: SupportedLanguage): PaymentMethodOption[] {
  return (lang || getStoredAppLanguage()) === "en" ? DEFAULT_PAYMENT_METHODS_EN : DEFAULT_PAYMENT_METHODS;
}

export function localizePaymentMethod<T extends PaymentMethodOption>(method: T, lang?: SupportedLanguage): T {
  const isEn = (lang || getStoredAppLanguage()) === "en";
  if (!isEn) return method;
  const matched = DEFAULT_PAYMENT_METHODS_EN.find((m) => m.id === method.id);
  if (matched) {
    return { ...method, name: matched.name, type: matched.type, badge: matched.badge };
  }
  return method;
}

export function detectCardBrand(digits: string): "Visa" | "Mastercard" | "Troy" | "American Express" | "Banka / Kredi Kartı" | "Debit / Credit Card" {
  const fallback = getStoredAppLanguage() === "en" ? "Debit / Credit Card" : "Banka / Kredi Kartı";
  if (!digits) return fallback;
  if (digits.startsWith("4")) return "Visa";
  if (/^9792/.test(digits)) return "Troy";
  if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/.test(digits)) return "Mastercard";
  if (/^(34|37)/.test(digits)) return "American Express";
  return fallback;
}

export function isValidCardLuhn(digits: string): boolean {
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function isValidCardExpiry(expiry: string): boolean {
  const match = expiry.trim().match(/^(\d{2})\/(\d{2})$/);
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return false;
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return year > currentYear || (year === currentYear && month >= currentMonth);
}

export function isValidCardCvc(cvc: string, brand?: string): boolean {
  const clean = cvc.replace(/\D/g, "");
  if (brand === "American Express") {
    return clean.length === 4;
  }
  return clean.length === 3 || clean.length === 4;
}

export interface ExpensePaymentMethod {
  id: string;
  name: string;
  icon: string;
  badge: string;
}

export const EXPENSE_PAYMENT_METHODS: ExpensePaymentMethod[] = [
  { id: "cash", name: "Nakit", icon: "💵", badge: "Elden / Cüzdan" },
  { id: "credit_card", name: "Kredi Kartı", icon: "💳", badge: "Banka / Kart" }
];

export const EXPENSE_PAYMENT_METHODS_EN: ExpensePaymentMethod[] = [
  { id: "cash", name: "Cash", icon: "💵", badge: "Cash / Wallet" },
  { id: "credit_card", name: "Credit Card", icon: "💳", badge: "Bank / Card" }
];

export function getLocalizedExpensePaymentMethods(lang?: SupportedLanguage): ExpensePaymentMethod[] {
  return (lang || getStoredAppLanguage()) === "en" ? EXPENSE_PAYMENT_METHODS_EN : EXPENSE_PAYMENT_METHODS;
}
