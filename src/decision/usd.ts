import type { AppLanguage } from '../types';

const usdFormatters = {
  en: new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2 }),
  id: new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2 }),
};

export function formatUsd(amount: number, language: AppLanguage) {
  return usdFormatters[language].format(amount);
}
