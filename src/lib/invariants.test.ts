import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  calculateCurrentStock,
  calculateStockStatus,
  calculateSuggestedPurchaseQuantity,
} from './calculations';
import { StockStatus } from '../types';

describe('Testes de Propriedade (Property-Based Testing - fast-check)', () => {
  // Invariante 1 & 2: Saldo = inicial + entradas - saídas; nunca NaN nem Infinity
  it('Invariante 1 & 2: saldo é sempre inicial + entradas - saídas e nunca resulta em NaN ou Infinity', () => {
    fc.assert(
      fc.property(
        fc.float({ min: -1000000, max: 1000000, noNaN: true }),
        fc.array(
          fc.record({
            id: fc.string(),
            materialId: fc.constant('mat-1'),
            date: fc.constant('2026-11-04'),
            type: fc.constantFrom('IN' as const, 'OUT' as const),
            quantity: fc.float({ min: 0, max: 100000, noNaN: true }),
            document: fc.string(),
            counterparty: fc.string(),
            responsible: fc.string(),
            isAdjustment: fc.constant(false),
          }),
          { maxLength: 50 }
        ),
        (initialStock, movements) => {
          const balance = calculateCurrentStock(initialStock, movements);
          expect(Number.isFinite(balance)).toBe(true);
          expect(Number.isNaN(balance)).toBe(false);

          const expectedSum = movements.reduce((acc, m) => {
            return m.type === 'IN' ? acc + m.quantity : acc - m.quantity;
          }, initialStock);
          expect(balance).toBeCloseTo(expectedSum, 3);
        }
      )
    );
  });

  // Invariante 4: A ordem das movimentações não altera o saldo final
  it('Invariante 4: comutativa - a permutação da ordem das movimentações não altera o saldo final', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 50000, noNaN: true }),
        fc.array(
          fc.record({
            id: fc.uuid(),
            materialId: fc.constant('mat-1'),
            date: fc.constant('2026-11-04'),
            type: fc.constantFrom('IN' as const, 'OUT' as const),
            quantity: fc.double({ min: 0.01, max: 1000, noNaN: true }),
            document: fc.string(),
            counterparty: fc.string(),
            responsible: fc.string(),
            isAdjustment: fc.constant(false),
          }),
          { minLength: 2, maxLength: 30 }
        ),
        (initialStock, movements) => {
          const balanceOriginal = calculateCurrentStock(initialStock, movements);
          // Inverter a ordem
          const reversedMovements = [...movements].reverse();
          const balanceReversed = calculateCurrentStock(initialStock, reversedMovements);

          expect(balanceOriginal).toBe(balanceReversed);
        }
      )
    );
  });

  // Invariante 5: O status é monotônico em relação ao saldo
  // (Zerado <= Crítico <= Baixo <= OK)
  it('Invariante 5: o status é monotônico em relação ao saldo crescente para um mínimo fixo', () => {
    const statusRank: Record<StockStatus, number> = {
      Zerado: 0,
      Crítico: 1,
      Baixo: 2,
      OK: 3,
    };

    fc.assert(
      fc.property(
        fc.double({ min: 1, max: 1000, noNaN: true }), // minStock positivo
        fc.double({ min: -500, max: 5000, noNaN: true }), // saldo 1
        fc.double({ min: 0.001, max: 1000, noNaN: true }), // delta positivo
        (minStock, stock1, delta) => {
          const stock2 = stock1 + delta;
          const status1 = calculateStockStatus(stock1, minStock);
          const status2 = calculateStockStatus(stock2, minStock);

          const rank1 = statusRank[status1];
          const rank2 = statusRank[status2];

          // Se stock2 > stock1, o rank2 deve ser maior ou igual a rank1
          expect(rank2).toBeGreaterThanOrEqual(rank1);
        }
      )
    );
  });

  // Invariante 6: Sugestão de compra é sempre >= 0 e nunca NaN
  it('Invariante 6: sugestão de compra é sempre >= 0 e nunca NaN ou Infinity', () => {
    fc.assert(
      fc.property(
        fc.float({ min: -10000, max: 50000, noNaN: true }),
        fc.float({ min: -1000, max: 10000, noNaN: true }),
        fc.float({ min: -5, max: 10, noNaN: true }),
        (currentStock, minStock, replenishFactor) => {
          const suggested = calculateSuggestedPurchaseQuantity(currentStock, minStock, replenishFactor);
          expect(suggested).toBeGreaterThanOrEqual(0);
          expect(Number.isFinite(suggested)).toBe(true);
          expect(Number.isNaN(suggested)).toBe(false);
        }
      )
    );
  });
});
