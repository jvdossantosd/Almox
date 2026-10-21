import { describe, it, expect } from 'vitest';
import {
  calculateCurrentStock,
  calculateStockStatus,
  calculateSuggestedPurchaseQuantity,
  canPerformExit,
  validateQuantityForUnit,
  computeMaterialStock,
} from './calculations';
import { Material, Movement } from '../types';

describe('Regras de Negócio e Cálculos de Estoque', () => {
  it('calcula o saldo atual corretamente com base em initialStock, entradas e saídas', () => {
    const movements: Movement[] = [
      {
        id: '1',
        date: '2026-01-01',
        type: 'IN',
        isAdjustment: false,
        materialId: 'm1',
        quantity: 50,
        document: 'NF-100',
        counterparty: 'Fornecedor A',
        responsible: 'Almoxarife',
      },
      {
        id: '2',
        date: '2026-01-05',
        type: 'OUT',
        isAdjustment: false,
        materialId: 'm1',
        quantity: 20,
        document: 'REQ-1',
        counterparty: 'TI',
        responsible: 'Almoxarife',
      },
      {
        id: '3',
        date: '2026-01-10',
        type: 'IN',
        isAdjustment: false,
        materialId: 'm1',
        quantity: 10,
        document: 'NF-102',
        counterparty: 'Fornecedor B',
        responsible: 'Almoxarife',
      },
    ];

    // initialStock = 10, totalIn = 60, totalOut = 20 -> Saldo = 50
    const stock = calculateCurrentStock(10, movements);
    expect(stock).toBe(50);
  });

  describe('calculateStockStatus', () => {
    it('retorna OK se minStock for 0 (sem controle)', () => {
      expect(calculateStockStatus(0, 0)).toBe('OK');
      expect(calculateStockStatus(100, 0)).toBe('OK');
    });

    it('retorna Zerado quando saldo for 0 ou menor', () => {
      expect(calculateStockStatus(0, 10)).toBe('Zerado');
      expect(calculateStockStatus(-5, 10)).toBe('Zerado');
    });

    it('retorna Crítico quando r = saldo / minStock <= 0.5', () => {
      // 5 / 50 = 0.1 -> Crítico
      expect(calculateStockStatus(5, 50)).toBe('Crítico');
      // 25 / 50 = 0.5 -> Crítico
      expect(calculateStockStatus(25, 50)).toBe('Crítico');
    });

    it('retorna Baixo quando 0.5 < r <= 1.0', () => {
      // 26 / 50 = 0.52 -> Baixo
      expect(calculateStockStatus(26, 50)).toBe('Baixo');
      // 50 / 50 = 1.0 -> Baixo (exatamente no mínimo)
      expect(calculateStockStatus(50, 50)).toBe('Baixo');
    });

    it('retorna OK quando r > 1.0', () => {
      // 51 / 50 = 1.02 -> OK
      expect(calculateStockStatus(51, 50)).toBe('OK');
      expect(calculateStockStatus(100, 50)).toBe('OK');
    });
  });

  describe('calculateSuggestedPurchaseQuantity', () => {
    it('calcula (minStock * replenishFactor) - saldo arredondado para cima', () => {
      // min = 50, factor = 2, saldo = 5 -> (50 * 2) - 5 = 95
      expect(calculateSuggestedPurchaseQuantity(5, 50, 2)).toBe(95);

      // min = 23, factor = 2, saldo = 4 -> (23 * 2) - 4 = 42
      expect(calculateSuggestedPurchaseQuantity(4, 23, 2)).toBe(42);

      // Se saldo for maior que min * factor, retorna 0
      expect(calculateSuggestedPurchaseQuantity(120, 50, 2)).toBe(0);

      // Se minStock for 0, retorna 0
      expect(calculateSuggestedPurchaseQuantity(10, 0, 2)).toBe(0);
    });
  });

  describe('canPerformExit', () => {
    it('bloqueia saída maior que o saldo quando allowNegativeStock for false', () => {
      const result = canPerformExit(10, 15, false);
      expect(result.allowed).toBe(false);
      expect(result.errorMessage).toContain('Saldo insuficiente');
    });

    it('permite saída maior que o saldo quando allowNegativeStock for true', () => {
      const result = canPerformExit(10, 15, true);
      expect(result.allowed).toBe(true);
    });

    it('permite saída menor ou igual ao saldo', () => {
      expect(canPerformExit(10, 10, false).allowed).toBe(true);
      expect(canPerformExit(10, 5, false).allowed).toBe(true);
    });

    it('bloqueia saída de quantidade menor ou igual a 0', () => {
      expect(canPerformExit(10, 0, false).allowed).toBe(false);
      expect(canPerformExit(10, -5, false).allowed).toBe(false);
    });
  });

  describe('validateQuantityForUnit', () => {
    it('rejeita números decimais para unidades inteiras (un, cx, pç)', () => {
      expect(validateQuantityForUnit(2.5, 'un').valid).toBe(false);
      expect(validateQuantityForUnit(3, 'un').valid).toBe(true);
      expect(validateQuantityForUnit(1.5, 'cx').valid).toBe(false);
    });

    it('aceita números decimais para unidades fracionáveis (kg, m, L)', () => {
      expect(validateQuantityForUnit(2.75, 'kg').valid).toBe(true);
      expect(validateQuantityForUnit(1.2, 'm').valid).toBe(true);
      expect(validateQuantityForUnit(0.5, 'L').valid).toBe(true);
    });
  });

  describe('computeMaterialStock', () => {
    it('computa todos os dados integrados do material', () => {
      const mat: Material = {
        id: 'm-test',
        code: 'MAT-001',
        name: 'Item de Teste',
        category: 'Acessórios',
        unit: 'un',
        initialStock: 10,
        minStock: 50,
        location: 'Prateleira A',
        defaultSupplier: 'Fornecedor X',
        unitCost: 15.5,
        active: true,
      };

      const movs: Movement[] = [
        {
          id: 'mov1',
          date: '2026-02-01T10:00:00',
          type: 'IN',
          isAdjustment: false,
          materialId: 'm-test',
          quantity: 20,
          document: 'NF-1',
          counterparty: 'Fornecedor X',
          responsible: 'João',
        },
        {
          id: 'mov2',
          date: '2026-02-05T14:00:00',
          type: 'OUT',
          isAdjustment: false,
          materialId: 'm-test',
          quantity: 25,
          document: 'REQ-1',
          counterparty: 'Manutenção',
          responsible: 'Maria',
        },
      ];

      // Saldo: 10 + 20 - 25 = 5
      const computed = computeMaterialStock(mat, movs, 2);
      expect(computed.currentStock).toBe(5);
      expect(computed.totalIn).toBe(20);
      expect(computed.totalOut).toBe(25);
      expect(computed.status).toBe('Crítico'); // 5 / 50 = 0.1 <= 0.5
      expect(computed.needsReplenishment).toBe(true);
      expect(computed.suggestedPurchaseQty).toBe(95); // 50*2 - 5 = 95
      expect(computed.totalValue).toBe(5 * 15.5);
      expect(computed.lastMovementDate).toBe('2026-02-05T14:00:00');
    });
  });
});
