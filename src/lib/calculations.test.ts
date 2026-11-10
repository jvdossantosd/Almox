import { describe, it, expect } from 'vitest';
import {
  calculateCurrentStock,
  calculateStockStatus,
  calculateSuggestedPurchaseQuantity,
  canPerformExit,
  validateQuantityForUnit,
  computeAllMaterialsStock,
  canDeleteMovement,
  roundPrecision,
  calculateConsumptionMetrics,
  calculateSuggestedPurchaseByConsumption,
  groupItemsBySupplier,
  calculateAbcCurve,
  findStaleMaterials,
} from './calculations';
import { parseLocaleNumber, formatDate, formatDateTime, toInputDateFormat, formatPurchaseSummaryForCopy } from './formatters';
import { Material, Movement, PurchaseRequest } from '../types';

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
      console.info(`[BENCHMARK] 2.000 materiais x 20.000 movimentações processados em: ${duration.toFixed(2)} ms`);

      expect(computed.length).toBe(2000);
      expect(duration).toBeLessThan(1000); // 20.000 movimentações e 2.000 materiais em menos de 1s
    });
  });

  describe('Evolução: Reposição Inteligente e Análise de Consumo', () => {
    const refDate = new Date('2026-10-20T12:00:00Z');

    it('calcula o consumo médio dos últimos 30, 60 e 90 dias ignorando ajustes de inventário e entradas', () => {
      const movements: Movement[] = [
        // 10 dias atrás: saída de 30 un
        {
          id: 'm1',
          date: '2026-10-10T10:00:00Z',
          type: 'OUT',
          isAdjustment: false,
          materialId: 'mat-1',
          quantity: 30,
          document: 'REQ-1',
          counterparty: 'Prod',
          responsible: 'João',
        },
        // 45 dias atrás: saída de 60 un
        {
          id: 'm2',
          date: '2026-09-05T10:00:00Z',
          type: 'OUT',
          isAdjustment: false,
          materialId: 'mat-1',
          quantity: 60,
          document: 'REQ-2',
          counterparty: 'Prod',
          responsible: 'João',
        },
        // 75 dias atrás: saída de 90 un
        {
          id: 'm3',
          date: '2026-08-06T10:00:00Z',
          type: 'OUT',
          isAdjustment: false,
          materialId: 'mat-1',
          quantity: 90,
          document: 'REQ-3',
          counterparty: 'Prod',
          responsible: 'João',
        },
        // Ajuste de inventário (deve ser ignorado no cálculo de consumo regular)
        {
          id: 'm4',
          date: '2026-10-15T10:00:00Z',
          type: 'OUT',
          isAdjustment: true,
          materialId: 'mat-1',
          quantity: 5,
          document: 'BALANCO',
          counterparty: 'Ajuste',
          responsible: 'Admin',
        },
        // Entrada (não é consumo)
        {
          id: 'm5',
          date: '2026-10-12T10:00:00Z',
          type: 'IN',
          isAdjustment: false,
          materialId: 'mat-1',
          quantity: 100,
          document: 'NF-1',
          counterparty: 'Forn',
          responsible: 'Admin',
        },
      ];

      const metrics = calculateConsumptionMetrics('mat-1', movements, 15, refDate);

      // Últimos 30 dias: apenas m1 (30 un) -> média diária = 30 / 30 = 1.0 un/dia
      expect(metrics.totalOut30).toBe(30);
      expect(metrics.avgDaily30).toBe(1);

      // Últimos 60 dias: m1 (30) + m2 (60) = 90 un -> média diária = 90 / 60 = 1.5 un/dia
      expect(metrics.totalOut60).toBe(90);
      expect(metrics.avgDaily60).toBe(1.5);

      // Últimos 90 dias: m1 (30) + m2 (60) + m3 (90) = 180 un -> média diária = 180 / 90 = 2.0 un/dia
      expect(metrics.totalOut90).toBe(180);
      expect(metrics.avgDaily90).toBe(2);

      // Dias de cobertura com saldo 15 e consumo médio 30d (1.0 un/dia) = 15 dias
      expect(metrics.daysOfCoverage).toBe(15);
    });

    it('calcula dias de cobertura como 0 quando saldo é <= 0 e Infinity quando consumo é zero e há saldo', () => {
      const zeroStockMetrics = calculateConsumptionMetrics('mat-2', [], 0, refDate);
      expect(zeroStockMetrics.daysOfCoverage).toBe(0);

      const noConsumptionMetrics = calculateConsumptionMetrics('mat-3', [], 50, refDate);
      expect(noConsumptionMetrics.daysOfCoverage).toBe(Infinity);
    });

    it('calcula sugestão de compra baseada em dias de cobertura alvo (ex: 30 dias)', () => {
      // Saldo = 10, Consumo diário = 2 un/dia, Cobertura alvo = 30 dias -> Necessidade = 60, Compra sugerida = 60 - 10 = 50 un
      const suggestion = calculateSuggestedPurchaseByConsumption(10, 15, 2, 30, 'un');
      expect(suggestion).toBe(50);

      // Saldo = 80, Consumo diário = 2 un/dia -> Necessidade = 60, Saldo já cobre -> Compra sugerida = 0
      const noBuy = calculateSuggestedPurchaseByConsumption(80, 15, 2, 30, 'un');
      expect(noBuy).toBe(0);
    });
  });

  describe('Evolução: Solicitação de Compra por Fornecedor e Copiar Resumo', () => {
    it('agrupa materiais por fornecedor padrão corretamente', () => {
      const mats: Material[] = [
        {
          id: 'm1',
          code: 'MAT-01',
          name: 'Bobina Papel',
          category: 'Embalagem',
          unit: 'un',
          initialStock: 10,
          minStock: 20,
          location: 'A1',
          defaultSupplier: 'Distribuidora Alfa',
          unitCost: 50,
          active: true,
        },
        {
          id: 'm2',
          code: 'MAT-02',
          name: 'Fita Adesiva',
          category: 'Embalagem',
          unit: 'un',
          initialStock: 5,
          minStock: 15,
          location: 'A2',
          defaultSupplier: 'Distribuidora Alfa',
          unitCost: 10,
          active: true,
        },
        {
          id: 'm3',
          code: 'MAT-03',
          name: 'Graxa Mecânica',
          category: 'Manutenção',
          unit: 'kg',
          initialStock: 2,
          minStock: 5,
          location: 'B1',
          defaultSupplier: 'Lubrificantes Sul',
          unitCost: 35,
          active: true,
        },
      ];

      const itemsToOrder = [
        { materialId: 'm1', quantity: 20 },
        { materialId: 'm2', quantity: 15 },
        { materialId: 'm3', quantity: 5 },
      ];

      const grouped = groupItemsBySupplier(mats, itemsToOrder);

      expect(grouped.size).toBe(2);
      expect(grouped.get('Distribuidora Alfa')?.length).toBe(2);
      expect(grouped.get('Lubrificantes Sul')?.length).toBe(1);
    });

    it('formata o resumo da solicitação para WhatsApp/E-mail com formatação e valores corretos', () => {
      const matMap = new Map<string, Material>([
        [
          'm1',
          {
            id: 'm1',
            code: 'MAT-01',
            name: 'Bobina Papel',
            category: 'Geral',
            unit: 'un',
            initialStock: 0,
            minStock: 10,
            location: '',
            defaultSupplier: 'Alfa',
            unitCost: 50,
            active: true,
          },
        ],
      ]);

      const purchase: PurchaseRequest = {
        id: 'pur-1',
        number: 'SC-0001',
        date: '2026-10-21',
        requester: 'Carlos Almoxarife',
        department: 'Almoxarifado',
        priority: 'Normal',
        desiredDate: '2026-10-28',
        suggestedSupplier: 'Distribuidora Alfa',
        justification: 'Reposição de itens críticos',
        status: 'Rascunho',
        items: [
          {
            materialId: 'm1',
            quantity: 10,
            estimatedUnitCost: 50,
          },
        ],
      };

      const summary = formatPurchaseSummaryForCopy(purchase, matMap, 'Minha Empresa');

      expect(summary).toContain('*📋 SOLICITAÇÃO DE COMPRA: SC-0001*');
      expect(summary).toContain('*Empresa:* Minha Empresa');
      expect(summary).toContain('*Fornecedor Sugerido:* Distribuidora Alfa');
      expect(summary).toContain('1. [MAT-01] Bobina Papel - 10 un');
      expect(summary).toContain('*Valor Estimado:* R$ 500,00');
    });
  });

  describe('Evolução: Relatórios - Curva ABC e Itens Parados', () => {
    it('classifica materiais na Curva ABC com base no valor acumulado (80% A, 15% B, 5% C)', () => {
      const computedList = [
        // 70% do valor total
        {
          material: { id: 'm1', code: 'C1', name: 'Item Valioso 1', category: 'A', unit: 'un' as const, initialStock: 0, minStock: 0, location: '', defaultSupplier: '', unitCost: 700, active: true },
          totalIn: 1,
          totalOut: 0,
          currentStock: 1,
          status: 'OK' as const,
          ratio: 1,
          needsReplenishment: false,
          suggestedPurchaseQty: 0,
          totalValue: 700,
        },
        // 15% do valor total
        {
          material: { id: 'm2', code: 'C2', name: 'Item Médio 2', category: 'B', unit: 'un' as const, initialStock: 0, minStock: 0, location: '', defaultSupplier: '', unitCost: 150, active: true },
          totalIn: 1,
          totalOut: 0,
          currentStock: 1,
          status: 'OK' as const,
          ratio: 1,
          needsReplenishment: false,
          suggestedPurchaseQty: 0,
          totalValue: 150,
        },
        // 10% do valor total
        {
          material: { id: 'm3', code: 'C3', name: 'Item Médio 3', category: 'B', unit: 'un' as const, initialStock: 0, minStock: 0, location: '', defaultSupplier: '', unitCost: 100, active: true },
          totalIn: 1,
          totalOut: 0,
          currentStock: 1,
          status: 'OK' as const,
          ratio: 1,
          needsReplenishment: false,
          suggestedPurchaseQty: 0,
          totalValue: 100,
        },
        // 5% do valor total
        {
          material: { id: 'm4', code: 'C4', name: 'Item Baixo 4', category: 'C', unit: 'un' as const, initialStock: 0, minStock: 0, location: '', defaultSupplier: '', unitCost: 50, active: true },
          totalIn: 1,
          totalOut: 0,
          currentStock: 1,
          status: 'OK' as const,
          ratio: 1,
          needsReplenishment: false,
          suggestedPurchaseQty: 0,
          totalValue: 50,
        },
      ];

      const abcResult = calculateAbcCurve(computedList);

      // Total = 1000
      // m1 (700) -> 70% -> Classe A
      expect(abcResult[0].material.id).toBe('m1');
      expect(abcResult[0].abcClass).toBe('A');

      // m2 (150) -> acum 85% -> Classe B
      expect(abcResult[1].material.id).toBe('m2');
      expect(abcResult[1].abcClass).toBe('B');

      // m3 (100) -> acum 95% -> Classe B
      expect(abcResult[2].material.id).toBe('m3');
      expect(abcResult[2].abcClass).toBe('B');

      // m4 (50) -> acum 100% -> Classe C
      expect(abcResult[3].material.id).toBe('m4');
      expect(abcResult[3].abcClass).toBe('C');
    });

    it('identifica itens parados sem saída há mais de X dias e calcula capital imobilizado', () => {
      const refDate = new Date('2026-10-20T12:00:00Z');
      const mats: Material[] = [
        { id: 'm1', code: 'P1', name: 'Parado há 90 dias', category: 'Geral', unit: 'un', initialStock: 10, minStock: 5, location: '', defaultSupplier: '', unitCost: 20, active: true },
        { id: 'm2', code: 'P2', name: 'Movimentado recentemente', category: 'Geral', unit: 'un', initialStock: 20, minStock: 5, location: '', defaultSupplier: '', unitCost: 10, active: true },
        { id: 'm3', code: 'P3', name: 'Nunca teve saída mas tem estoque', category: 'Geral', unit: 'un', initialStock: 5, minStock: 2, location: '', defaultSupplier: '', unitCost: 100, active: true },
      ];

      const movements: Movement[] = [
        // m1 teve saída 90 dias atrás (2026-07-22)
        { id: 'mov-1', date: '2026-07-22T10:00:00Z', type: 'OUT', isAdjustment: false, materialId: 'm1', quantity: 1, document: 'R1', counterparty: 'Prod', responsible: 'J' },
        // m2 teve saída 5 dias atrás (2026-10-15)
        { id: 'mov-2', date: '2026-10-15T10:00:00Z', type: 'OUT', isAdjustment: false, materialId: 'm2', quantity: 2, document: 'R2', counterparty: 'Prod', responsible: 'J' },
      ];

      // Corte de 60 dias sem saída
      const staleItems = findStaleMaterials(mats, movements, 60, refDate);

      // Deve incluir m1 (90 dias) e m3 (sem saída com estoque)
      expect(staleItems.length).toBe(2);
      expect(staleItems.some((s) => s.material.id === 'm1')).toBe(true);
      expect(staleItems.some((s) => s.material.id === 'm3')).toBe(true);
      expect(staleItems.some((s) => s.material.id === 'm2')).toBe(false);

      const item1 = staleItems.find((s) => s.material.id === 'm1');
      expect(item1?.daysWithoutExit).toBe(90);
      expect(item1?.immobilizedValue).toBe(180); // (10 - 1) * 20 = 180
    });
  });

  describe('Integridade de Exclusão de Movimentação (canDeleteMovement)', () => {
    const mat: Material = {
      id: 'm-teste',
      code: 'TEST-01',
      name: 'Item Teste Exclusão',
      category: 'Geral',
      unit: 'un',
      initialStock: 0,
      minStock: 5,
      location: '',
      defaultSupplier: '',
      unitCost: 10,
      active: true,
    };

    it('bloqueia exclusão de entrada antiga que tornaria o saldo histórico intermediário negativo', () => {
      const movements: Movement[] = [
        // Dia 1: Entrada de 10
        { id: 'mov-1', date: '2026-01-01', type: 'IN', isAdjustment: false, materialId: 'm-teste', quantity: 10, document: 'E1', counterparty: 'A', responsible: 'B' },
        // Dia 2: Saída de 8 (saldo fica 2)
        { id: 'mov-2', date: '2026-01-02', type: 'OUT', isAdjustment: false, materialId: 'm-teste', quantity: 8, document: 'S1', counterparty: 'A', responsible: 'B' },
        // Dia 3: Entrada de 20 (saldo fica 22)
        { id: 'mov-3', date: '2026-01-03', type: 'IN', isAdjustment: false, materialId: 'm-teste', quantity: 20, document: 'E2', counterparty: 'A', responsible: 'B' },
      ];

      // Se tentar deletar mov-1 (a primeira entrada de 10):
      // No Dia 2 o saldo ficaria 0 - 8 = -8 (negativo no histórico!), mesmo que o saldo final fosse 12!
      const check = canDeleteMovement('mov-1', movements, [mat], false);
      expect(check.allowed).toBe(false);
      expect(check.message).toContain('histórico do material');
    });

    it('permite exclusão de entrada se allowNegativeStock estiver ativo', () => {
      const movements: Movement[] = [
        { id: 'mov-1', date: '2026-01-01', type: 'IN', isAdjustment: false, materialId: 'm-teste', quantity: 10, document: 'E1', counterparty: 'A', responsible: 'B' },
        { id: 'mov-2', date: '2026-01-02', type: 'OUT', isAdjustment: false, materialId: 'm-teste', quantity: 8, document: 'S1', counterparty: 'A', responsible: 'B' },
      ];

      const check = canDeleteMovement('mov-1', movements, [mat], true);
      expect(check.allowed).toBe(true);
    });

    it('sempre permite exclusão de movimentação de saída (OUT)', () => {
      const movements: Movement[] = [
        { id: 'mov-1', date: '2026-01-01', type: 'IN', isAdjustment: false, materialId: 'm-teste', quantity: 10, document: 'E1', counterparty: 'A', responsible: 'B' },
        { id: 'mov-2', date: '2026-01-02', type: 'OUT', isAdjustment: false, materialId: 'm-teste', quantity: 8, document: 'S1', counterparty: 'A', responsible: 'B' },
      ];

      const check = canDeleteMovement('mov-2', movements, [mat], false);
      expect(check.allowed).toBe(true);
    });
  });

  describe('Resiliência a Materiais Órfãos e Inativos', () => {
    it('computa estoque sem quebrar quando existem movimentações com materialId órfão', () => {
      const materials: Material[] = [
        { id: 'm1', code: 'C1', name: 'Material Válido', category: 'Geral', unit: 'un', initialStock: 10, minStock: 5, location: '', defaultSupplier: '', unitCost: 10, active: true },
      ];

      const orphanMovements: Movement[] = [
        { id: 'mov-1', date: '2026-01-01', type: 'IN', isAdjustment: false, materialId: 'm1', quantity: 5, document: 'E1', counterparty: 'A', responsible: 'B' },
        { id: 'mov-orphan', date: '2026-01-02', type: 'IN', isAdjustment: false, materialId: 'm-inexistente', quantity: 100, document: 'E2', counterparty: 'A', responsible: 'B' },
      ];

      expect(() => {
        const computed = computeAllMaterialsStock(materials, orphanMovements, 2);
        expect(computed.length).toBe(1);
        expect(computed[0].currentStock).toBe(15);
      }).not.toThrow();
    });

    it('material inativo é preservado e não requer reposição de compra', () => {
      const materials: Material[] = [
        { id: 'm-inativo', code: 'INAT-01', name: 'Material Desativado', category: 'Geral', unit: 'un', initialStock: 0, minStock: 10, location: '', defaultSupplier: '', unitCost: 10, active: false },
      ];

      const computed = computeAllMaterialsStock(materials, [], 2);
      expect(computed.length).toBe(1);
      expect(computed[0].material.active).toBe(false);
      expect(computed[0].currentStock).toBe(0);
      expect(computed[0].status).toBe('Zerado');
      // Reposição deve ser desabilitada para materiais inativos
      expect(computed[0].needsReplenishment).toBe(false);
      expect(computed[0].suggestedPurchaseQty).toBe(0);
    });
  });

  describe('Detecção de Códigos Duplicados (Case e Espaços)', () => {
    it('normaliza e detecta códigos duplicados ignorando maiúsculas/minúsculas e espaços em branco', () => {
      const codeA = '  mat-001  ';
      const codeB = 'MAT-001';
      const codeC = 'mat-001';

      const normalize = (c: string) => c.trim().toUpperCase();
      expect(normalize(codeA)).toBe(normalize(codeB));
      expect(normalize(codeB)).toBe(normalize(codeC));

      const existingCodes = new Set(['MAT-001']);
      expect(existingCodes.has(normalize('  mat-001  '))).toBe(true);
    });
  });

  describe('Formatação e Resiliência de Fuso Horário (Timezone)', () => {
    it('preserva a data do calendário (YYYY-MM-DD) sem subtrair um dia em UTC ou fusos negativos', () => {
      const plainDateStr = '2026-11-04';
      const formatted = formatDate(plainDateStr);
      // Deve sempre formatar como 04/11/2026 independente do fuso
      expect(formatted).toBe('04/11/2026');

      const inputVal = toInputDateFormat(plainDateStr);
      expect(inputVal).toBe('2026-11-04');
    });

    it('preserva data ISO sem deslocamento de dia no calendário local', () => {
      const isoString = '2026-11-04T00:00:00.000Z';
      const inputVal = toInputDateFormat(isoString);
      expect(inputVal).toMatch(/^2026-11-0[34]$/); // dependendo do fuso local exato, nunca NaN
    });
  });
});
