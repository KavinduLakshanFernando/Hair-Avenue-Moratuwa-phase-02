import type { ConfigService } from '@nestjs/config';

export interface CashDrawerRuntimeConfig {
  defaultOpeningAmount: number;
  currency: string;
  timezone: string;
  denominations: number[];
}

export function readCashDrawerConfig(config: ConfigService): CashDrawerRuntimeConfig {
  const nested = config.get<CashDrawerRuntimeConfig>('cashDrawer');
  if (nested?.defaultOpeningAmount != null) {
    return {
      defaultOpeningAmount: Number(nested.defaultOpeningAmount),
      currency: nested.currency || 'LKR',
      timezone: nested.timezone || 'Asia/Colombo',
      denominations:
        nested.denominations?.length > 0
          ? nested.denominations
          : [5000, 2000, 1000, 500, 100, 50, 20, 10, 5, 2, 1],
    };
  }

  const defaultOpeningAmount = parseFloat(
    config.get<string>('CASH_DRAWER_DEFAULT_OPENING_AMOUNT') || '50000',
  );
  const currency = config.get<string>('CASH_DRAWER_CURRENCY') || 'LKR';
  const timezone = config.get<string>('CASH_DRAWER_TIMEZONE') || 'Asia/Colombo';
  const denominations = (config.get<string>('CASH_DRAWER_DENOMINATIONS') ||
    '5000,2000,1000,500,100,50,20,10,5,2,1')
    .split(',')
    .map((d) => parseInt(d.trim(), 10))
    .filter((n) => Number.isFinite(n) && n > 0);

  return {
    defaultOpeningAmount: Number.isFinite(defaultOpeningAmount) ? defaultOpeningAmount : 50000,
    currency,
    timezone,
    denominations: denominations.length ? denominations : [5000, 2000, 1000, 500, 100, 50, 20, 10, 5, 2, 1],
  };
}