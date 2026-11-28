import { describe, expect, it } from 'vitest';
import { budgetStatus } from '@/domain/finance';
import type { Budget, Transaction } from '@/domain/types';

const ts = '2026-11-01T00:00:00Z';
const budget = (category: string, limit: number): Budget => ({ id: category, category, monthlyLimitCents: limit, createdAt: ts, updatedAt: ts });
const tx = (category: string, cents: number, date = '2026-11-10', type: Transaction['type'] = 'expense'): Transaction => ({
  id: `${category}-${cents}-${date}`,
  type,
  amountCents: cents,
  date,
  category,
  accountId: null,
  transferAccountId: null,
  description: null,
  paymentMethod: null,
  recurringId: null,
  createdAt: ts,
  updatedAt: ts,
});

describe('orçamentos', () => {
  const txs = [tx('Alimentação', 45_000), tx('Alimentação', 40_000), tx('Lazer', 5_000), tx('Transporte', 30_000), tx('Lazer', 99_000, '2026-10-30'), tx('Salário', 500_000, '2026-11-05', 'income')];
  const r = budgetStatus([budget('Alimentação', 80_000), budget('Lazer', 20_000), budget('Transporte', 35_000)], txs, '2026-11-01', '2026-11-30');

  it('soma só despesas do período por categoria', () => {
    expect(r.find((s) => s.budget.category === 'Lazer')?.spentCents).toBe(5_000);
  });

  it('marca estouro acima de 100% e aviso a partir de 80%', () => {
    expect(r.find((s) => s.budget.category === 'Alimentação')).toMatchObject({ state: 'over', remainingCents: -5_000 });
    expect(r.find((s) => s.budget.category === 'Transporte')?.state).toBe('warning');
    expect(r.find((s) => s.budget.category === 'Lazer')?.state).toBe('ok');
  });

  it('ordena do mais comprometido para o menos', () => {
    expect(r.map((s) => s.budget.category)).toEqual(['Alimentação', 'Transporte', 'Lazer']);
  });
});
