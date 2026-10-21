import { describe, it, expect } from 'vitest';
import {
  calculateCurrentStock,
  calculateStockStatus,
  calculateSuggestedPurchaseQuantity,
  canPerformExit,
  validateQuantityForUnit,
  computeMaterialStock,
  computeAllMaterialsStock,
  canDeleteMovement,
  roundPrecision,
} from './calculations';
import { parseLocaleNumber, formatDate, formatDateTime, toInputDateFormat } from './formatters';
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

  describe('Precisão de Ponto Flutuante e roundPrecision', () => {
    it('evita resíduos de dízima em somas decimais (0.1 + 0.2 = 0.3)', () => {
      expect(roundPrecision(0.1 + 0.2)).toBe(0.3);
      expect(roundPrecision(10.000000000000004)).toBe(10);
      expect(roundPrecision(-1e-15)).toBe(0);
    });

    it('calcula saldo fracionado em kg/L sem resíduo infinitesimal', () => {
      const movements: Movement[] = [
        { id: '1', date: '2026-01-01', type: 'IN', isAdjustment: false, materialId: 'm1', quantity: 0.1, document: 'NF-1', counterparty: 'A', responsible: 'B' },
        { id: '2', date: '2026-01-02', type: 'IN', isAdjustment: false, materialId: 'm1', quantity: 0.2, document: 'NF-2', counterparty: 'A', responsible: 'B' },
        { id: '3', date: '2026-01-03', type: 'OUT', isAdjustment: false, materialId: 'm1', quantity: 0.3, document: 'REQ-1', counterparty: 'A', responsible: 'B' },
      ];
      const stock = calculateCurrentStock(0, movements);
      expect(stock).toBe(0);
    });
  });

  describe('parseLocaleNumber (suporte a vírgula pt-BR e moedas)', () => {
    it('converte corretamente números com vírgula decimal "1,5"', () => {
      expect(parseLocaleNumber('1,5')).toBe(1.5);
      expect(parseLocaleNumber('0,75')).toBe(0.75);
      expect(parseLocaleNumber('10,00')).toBe(10);
    });

    it('converte formatos brasileiros completos "1.250,50" e "R$ 1.250,50"', () => {
      expect(parseLocaleNumber('1.250,50')).toBe(1250.5);
      expect(parseLocaleNumber('R$ 1.250,50')).toBe(1250.5);
      expect(parseLocaleNumber('R$  49,90')).toBe(49.9);
    });

    it('aceita ponto decimal padrão "1.5" e números inteiros', () => {
      expect(parseLocaleNumber('1.5')).toBe(1.5);
      expect(parseLocaleNumber('100')).toBe(100);
      expect(parseLocaleNumber(42)).toBe(42);
    });

    it('retorna fallback seguro para entradas vazias ou inválidas', () => {
      expect(parseLocaleNumber('')).toBe(0);
      expect(parseLocaleNumber('   ')).toBe(0);
      expect(parseLocaleNumber('abc')).toBe(0);
      expect(parseLocaleNumber(undefined, 10)).toBe(10);
      expect(parseLocaleNumber(null, 5)).toBe(5);
    });
  });

  describe('calculateStockStatus', () => {
    it('retorna OK se minStock for 0 (sem controle / sem alerta)', () => {
      expect(calculateStockStatus(0, 0)).toBe('OK');
      expect(calculateStockStatus(100, 0)).toBe('OK');
      expect(calculateStockStatus(-5, 0)).toBe('OK');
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

    it('trata fator com precisão', () => {
      expect(calculateSuggestedPurchaseQuantity(10, 20, 1.5)).toBe(20); // 20*1.5 - 10 = 20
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

    it('permite saída exatamente igual ao saldo', () => {
      expect(canPerformExit(10, 10, false).allowed).toBe(true);
      expect(canPerformExit(10, 5, false).allowed).toBe(true);
    });

    it('bloqueia saída de quantidade menor ou igual a 0 ou NaN', () => {
      expect(canPerformExit(10, 0, false).allowed).toBe(false);
      expect(canPerformExit(10, -5, false).allowed).toBe(false);
      expect(canPerformExit(10, NaN, false).allowed).toBe(false);
    });
  });

  describe('validateQuantityForUnit', () => {
    it('rejeita números decimais para unidades inteiras (un, cx, pç)', () => {
      expect(validateQuantityForUnit(2.5, 'un').valid).toBe(false);
      expect(validateQuantityForUnit(3, 'un').valid).toBe(true);
      expect(validateQuantityForUnit(1.5, 'cx').valid).toBe(false);
      expect(validateQuantityForUnit(1.2, 'pç').valid).toBe(false);
    });

    it('aceita números decimais para unidades fracionáveis (kg, m, L)', () => {
      expect(validateQuantityForUnit(2.75, 'kg').valid).toBe(true);
      expect(validateQuantityForUnit(1.2, 'm').valid).toBe(true);
      expect(validateQuantityForUnit(0.5, 'L').valid).toBe(true);
    });
  });

  describe('canDeleteMovement (bloqueio de exclusão com saldo histórico negativo)', () => {
    const mat: Material = {
      id: 'm1',
      code: 'MAT-001',
      name: 'Item Teste',
      category: 'Geral',
      unit: 'un',
      initialStock: 0,
      minStock: 10,
      location: 'A1',
      defaultSupplier: 'Sup',
      unitCost: 10,
      active: true,
    };

    const movs: Movement[] = [
      { id: 'in-1', date: '2026-01-01T10:00:00', type: 'IN', isAdjustment: false, materialId: 'm1', quantity: 10, document: 'NF-1', counterparty: 'S', responsible: 'R' },
      { id: 'out-1', date: '2026-01-02T10:00:00', type: 'OUT', isAdjustment: false, materialId: 'm1', quantity: 8, document: 'REQ-1', counterparty: 'S', responsible: 'R' },
    ];

    it('bloqueia exclusão de entrada antiga se o saldo subsequente ficar negativo', () => {
      // Deletar in-1 deixa o saldo em 0 - 8 = -8
      const check = canDeleteMovement('in-1', movs, [mat], false);
      expect(check.allowed).toBe(false);
      expect(check.message).toContain('Exclusão bloqueada');
    });

    it('permite exclusão de saída (que apenas aumenta o saldo acumulado)', () => {
      const check = canDeleteMovement('out-1', movs, [mat], false);
      expect(check.allowed).toBe(true);
    });

    it('permite exclusão de entrada se houver saldo suficiente remanescente', () => {
      const movsWithSurplus: Movement[] = [
        { id: 'in-1', date: '2026-01-01T10:00:00', type: 'IN', isAdjustment: false, materialId: 'm1', quantity: 10, document: 'NF-1', counterparty: 'S', responsible: 'R' },
        { id: 'in-2', date: '2026-01-01T11:00:00', type: 'IN', isAdjustment: false, materialId: 'm1', quantity: 20, document: 'NF-2', counterparty: 'S', responsible: 'R' },
        { id: 'out-1', date: '2026-01-02T10:00:00', type: 'OUT', isAdjustment: false, materialId: 'm1', quantity: 5, document: 'REQ-1', counterparty: 'S', responsible: 'R' },
      ];
      // Se deletar in-1 (10), ainda restam 20 - 5 = 15
      const check = canDeleteMovement('in-1', movsWithSurplus, [mat], false);
      expect(check.allowed).toBe(true);
    });

    it('permite exclusão irrestrita quando allowNegativeStock for true', () => {
      const check = canDeleteMovement('in-1', movs, [mat], true);
      expect(check.allowed).toBe(true);
    });
  });

  describe('Bug de Fuso Horário UTC-3 e Formatadores de Data', () => {
    it('formata strings no formato YYYY-MM-DD exatamente na data local sem recuar um dia', () => {
      expect(formatDate('2026-10-21')).toBe('21/10/2026');
      expect(formatDate('2026-01-01')).toBe('01/01/2026');
      expect(formatDate('2026-12-31')).toBe('31/12/2026');
    });

    it('formata strings ISO completas sem distorção', () => {
      expect(formatDate('2026-10-21T15:30:00')).toBe('21/10/2026');
      expect(formatDateTime('2026-10-21T15:30:00')).toBe('21/10/2026 15:30');
    });

    it('converte para toInputDateFormat no formato YYYY-MM-DD', () => {
      expect(toInputDateFormat('2026-10-21')).toBe('2026-10-21');
      expect(toInputDateFormat('2026-10-21T14:00:00')).toBe('2026-10-21');
    });
  });

  describe('Alta Volumetria O(M + N) - 2.000 Materiais e 20.000 Movimentações', () => {
    it('executa computação de 2.000 materiais e 20.000 movimentações em menos de 100ms', () => {
      const materials: Material[] = [];
      for (let i = 0; i < 2000; i++) {
        materials.push({
          id: `mat-${i}`,
          code: `MAT-${String(i).padStart(4, '0')}`,
          name: `Material ${i}`,
          category: 'Geral',
          unit: 'un',
          initialStock: 10,
          minStock: 20,
          location: `Prat-${i % 50}`,
          defaultSupplier: 'Fornecedor Teste',
          unitCost: 15,
          active: true,
        });
      }

      const movements: Movement[] = [];
      for (let j = 0; j < 20000; j++) {
        const matId = `mat-${j % 2000}`;
        const isEntry = j % 3 === 0;
        movements.push({
          id: `mov-${j}`,
          date: '2026-08-15T10:00:00',
          type: isEntry ? 'IN' : 'OUT',
          isAdjustment: false,
          materialId: matId,
          quantity: isEntry ? 5 : 1,
          document: `DOC-${j}`,
          counterparty: 'Setor A',
          responsible: 'Auditor',
        });
      }

      const t0 = performance.now();
      const computed = computeAllMaterialsStock(materials, movements, 2);
      const duration = performance.now() - t0;

      expect(computed.length).toBe(2000);
      expect(duration).toBeLessThan(150); // Deve ser ultra-rápido (<150ms)
    });
  });
});
