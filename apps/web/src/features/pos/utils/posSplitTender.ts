/** Auto-balance helpers for POS mixed (cash + card) tender. Amounts in LKR. */

export function roundMoney2(n: number): string {
  return Math.max(0, n).toFixed(2);
}

export function parseMoney(value: string): number {
  const parsed = parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function cardPortionForCash(totalDue: number, cashPortion: number): string {
  if (totalDue <= 0) return '0.00';
  const cash = Math.min(Math.max(0, cashPortion), totalDue);
  return roundMoney2(totalDue - cash);
}

export function cashPortionForCard(totalDue: number, cardPortion: number): string {
  if (totalDue <= 0) return '0.00';
  const card = Math.min(Math.max(0, cardPortion), totalDue);
  return roundMoney2(totalDue - card);
}

export function splitAllocationsMatchTotal(
  totalDue: number,
  ...portions: number[]
): boolean {
  if (totalDue <= 0) return false;
  const sum = portions.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
  return Math.abs(sum - totalDue) <= 0.01;
}

export type MixedPaymentMethod = 'CASH' | 'CARD' | 'BANK_TRANSFER';

/**
 * After editing one split field, compute companion field(s) so allocations sum to `totalDue`.
 * - 2 methods: the non-edited method absorbs the remainder.
 * - 3 methods (cash + card + bank): editing cash or card auto-fills bank; editing bank adjusts card.
 */
export function autoBalanceMixedSplit(
  totalDue: number,
  methods: MixedPaymentMethod[],
  edited: MixedPaymentMethod,
  cashStr: string,
  cardStr: string,
  bankStr: string,
): { cash?: string; card?: string; bank?: string } {
  if (totalDue <= 0 || methods.length < 2) return {};

  const cash = parseMoney(cashStr);
  const card = parseMoney(cardStr);
  const bank = parseMoney(bankStr);

  if (methods.length === 2) {
    const other = methods.find((m) => m !== edited);
    if (!other) return {};
    const editedAmount = edited === 'CASH' ? cash : edited === 'CARD' ? card : bank;
    const rem = Math.max(0, totalDue - editedAmount);
    if (other === 'CASH') return { cash: roundMoney2(rem) };
    if (other === 'CARD') return { card: roundMoney2(rem) };
    return { bank: roundMoney2(rem) };
  }

  if (methods.length === 3) {
    if (edited === 'CASH' || edited === 'CARD') {
      const rem = Math.max(0, totalDue - cash - card);
      return { bank: roundMoney2(rem) };
    }
    if (edited === 'BANK_TRANSFER') {
      const rem = Math.max(0, totalDue - cash - bank);
      return { card: roundMoney2(rem) };
    }
  }

  return {};
}