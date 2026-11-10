import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  calculateCurrentStock,
  calculateStockStatus,
  calculateSuggestedPurchaseQuantity,
} from './calculations';
import { StockStatus } from '../types';
import { useInventoryStore } from '../store/useInventoryStore';
import { sanitizeExcelValue, desanitizeExcelValue, parseMaterialsData } from './excel';
import { validateAndSanitizeStoredState } from './storage';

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

  // Invariante 3: Desfazer (Undo) retorna o estado original exato
  it('Invariante 3: desfazer (undo) restaura o estado prévio exato em lançamentos únicos, lotes e exclusões', () => {
    const store = useInventoryStore.getState();
    store.clearAllData();

    // Cria material de teste
    const matId = store.addMaterial({
      code: 'INV-001',
      name: 'Material Invariante 3',
      category: 'Elétrica',
      unit: 'un',
      initialStock: 50,
      minStock: 10,
      location: 'Prateleira A1',
      defaultSupplier: 'Distribuidor Teste',
      unitCost: 10,
    });

    const initialMovs = [...useInventoryStore.getState().movements];
    expect(initialMovs.length).toBe(0);

    // 1. Undo de lançamento individual
    const addRes = useInventoryStore.getState().addMovement({
      materialId: matId,
      date: '2026-11-04',
      type: 'IN',
      quantity: 15,
      document: 'DOC-UNDO-1',
      counterparty: 'Fornecedor',
      responsible: 'Operador',
      isAdjustment: false,
    });
    expect(addRes.success).toBe(true);
    expect(useInventoryStore.getState().movements.length).toBe(1);

    // Executa o undo através do activeToast
    const toast1 = useInventoryStore.getState().activeToast;
    expect(toast1?.onUndo).toBeDefined();
    toast1?.onUndo?.();

    // Verifica restauração do estado original
    expect(useInventoryStore.getState().movements.length).toBe(0);

    // 2. Undo de lançamento em lote
    const batchRes = useInventoryStore.getState().addBatchMovements([
      {
        materialId: matId,
        date: '2026-11-04',
        type: 'IN',
        quantity: 10,
        document: 'DOC-BATCH-1',
        counterparty: 'A',
        responsible: 'Op',
        isAdjustment: false,
      },
      {
        materialId: matId,
        date: '2026-11-04',
        type: 'IN',
        quantity: 20,
        document: 'DOC-BATCH-2',
        counterparty: 'B',
        responsible: 'Op',
        isAdjustment: false,
      },
    ]);
    expect(batchRes.success).toBe(true);
    expect(useInventoryStore.getState().movements.length).toBe(2);

    const toast2 = useInventoryStore.getState().activeToast;
    expect(toast2?.onUndo).toBeDefined();
    toast2?.onUndo?.();

    expect(useInventoryStore.getState().movements.length).toBe(0);

    // 3. Undo de exclusão de movimentação
    useInventoryStore.getState().addMovement({
      materialId: matId,
      date: '2026-11-04',
      type: 'IN',
      quantity: 30,
      document: 'DOC-EXCLUSAO',
      counterparty: 'Fornecedor C',
      responsible: 'Operador',
      isAdjustment: false,
    });
    const movId = useInventoryStore.getState().movements[0].id;
    expect(useInventoryStore.getState().movements.length).toBe(1);

    const delRes = useInventoryStore.getState().deleteMovement(movId);
    expect(delRes.success).toBe(true);
    expect(useInventoryStore.getState().movements.length).toBe(0);

    const toast3 = useInventoryStore.getState().activeToast;
    expect(toast3?.onUndo).toBeDefined();
    toast3?.onUndo?.();

    expect(useInventoryStore.getState().movements.length).toBe(1);
    expect(useInventoryStore.getState().movements[0].id).toBe(movId);
  });

  // Invariante 7: Exportação e importação preserva todos os dados (JSON e Excel), incluindo caracteres especiais e acentos
  it('Invariante 7: exportação e importação preserva caracteres especiais (=+-@), acentos e valores decimais sem distorção', () => {
    const store = useInventoryStore.getState();
    store.clearAllData();

    // Material com caracteres especiais, acentos e prefixos que ativam sanitização
    const matSpecial = {
      code: '=CAB-001',
      name: 'Extensão Elétrica Reforçada (10m) - Aço/Açúcar & Água',
      category: '+Ferramentas / Especiais',
      unit: 'cx' as const,
      initialStock: 12.75,
      minStock: 5.5,
      unitCost: 189.99,
      location: '@Prateleira A-1 / Seção Ç',
      defaultSupplier: '-Fornecedor & Cia Ltda - São Paulo',
    };

    store.addMaterial(matSpecial);

    // 1. Integridade no JSON export/import
    const exportedJSON = store.exportDataAsJSON();
    expect(exportedJSON).toContain('=CAB-001');
    expect(exportedJSON).toContain('Extensão Elétrica Reforçada (10m) - Aço/Açúcar & Água');
    expect(exportedJSON).toContain('+Ferramentas / Especiais');
    expect(exportedJSON).toContain('@Prateleira A-1 / Seção Ç');
    expect(exportedJSON).toContain('-Fornecedor & Cia Ltda - São Paulo');

    const parsedJson = JSON.parse(exportedJSON);
    const restoredMat = parsedJson.materials[0];
    expect(restoredMat.code).toBe(matSpecial.code);
    expect(restoredMat.name).toBe(matSpecial.name);
    expect(restoredMat.category).toBe(matSpecial.category);
    expect(restoredMat.unitCost).toBe(matSpecial.unitCost);
    expect(restoredMat.initialStock).toBe(matSpecial.initialStock);

    // 2. Integridade no Excel: sanitização prefixa apóstrofo e desanitização remove sem acumular
    const sanitizedCode = sanitizeExcelValue(matSpecial.code);
    expect(sanitizedCode).toBe("'=CAB-001");
    expect(desanitizeExcelValue(sanitizedCode)).toBe('=CAB-001');

    // Múltiplos ciclos de sanitização/desanitização não acumulam apóstrofos
    const cycle1 = desanitizeExcelValue(sanitizeExcelValue(matSpecial.code));
    const cycle2 = desanitizeExcelValue(sanitizeExcelValue(cycle1));
    expect(cycle2).toBe(matSpecial.code);

    // Preservação na leitura de linhas com cabeçalhos e caracteres especiais
    const rawExcelRow = [
      {
        'Código': sanitizeExcelValue(matSpecial.code),
        'Material': sanitizeExcelValue(matSpecial.name),
        'Categoria': sanitizeExcelValue(matSpecial.category),
        'Unidade': matSpecial.unit,
        'Estoque Mínimo': '5,5',
        'Estoque Inicial': '12,75',
        'Custo Unit. (R$)': '189,99',
        'Localização': sanitizeExcelValue(matSpecial.location),
        'Fornecedor Padrão': sanitizeExcelValue(matSpecial.defaultSupplier),
      },
    ];

    const parsedExcel = parseMaterialsData(rawExcelRow);
    expect(parsedExcel.valid.length).toBe(1);
    expect(parsedExcel.valid[0].code).toBe(matSpecial.code);
    expect(parsedExcel.valid[0].name).toBe(matSpecial.name);
    expect(parsedExcel.valid[0].category).toBe(matSpecial.category);
    expect(parsedExcel.valid[0].location).toBe(matSpecial.location);
    expect(parsedExcel.valid[0].defaultSupplier).toBe(matSpecial.defaultSupplier);
    expect(parsedExcel.valid[0].minStock).toBe(5.5);
    expect(parsedExcel.valid[0].initialStock).toBe(12.75);
    expect(parsedExcel.valid[0].unitCost).toBe(189.99);
  });

  // Invariante 8: Migração de qualquer versão legada nunca perde registros e repara campos corrompidos
  it('Invariante 8: migração de esquemas legados valida, repara campos corrompidos e preserva todos os registros existentes', () => {
    // Simula dados legados e parcialmente degradados de versões antigas sem schema
    const legacyRawData = {
      materials: [
        {
          id: 'leg-1',
          code: 'LEG-01',
          name: 'Material Legado V0',
          // Campos faltando propositalmente
          initialStock: '15.5', // string em vez de número
          minStock: null, // nulo
          unitCost: undefined, // indefinido
        },
        {
          // Registro extremamente corrompido
          id: '',
          code: '',
          name: '',
        },
      ],
      movements: [
        {
          id: 'mov-leg-1',
          materialId: 'leg-1',
          type: 'SAIDA_LEGADA', // tipo inválido
          quantity: '8.2', // string
          document: null,
        },
      ],
      settings: {
        companyName: 'Empresa Legada',
        replenishFactor: 0, // valor inválido (< 1)
      },
    };

    const sanitized = validateAndSanitizeStoredState(legacyRawData);

    // Nenhum material é descartado
    expect(sanitized.materials.length).toBe(2);
    // Primeiro material reparado com integridade
    expect(sanitized.materials[0].id).toBe('leg-1');
    expect(sanitized.materials[0].code).toBe('LEG-01');
    expect(sanitized.materials[0].initialStock).toBe(15.5);
    expect(sanitized.materials[0].minStock).toBe(0); // reparado para 0
    expect(sanitized.materials[0].unitCost).toBe(0); // reparado para 0
    expect(sanitized.materials[0].category).toBe('Geral'); // fallback seguro

    // Segundo material corrompido ganha identificadores e nomes seguros sem quebrar o app
    expect(sanitized.materials[1].id).toBe('mat-1');
    expect(sanitized.materials[1].code).toBe('COD-1');
    expect(sanitized.materials[1].name).toBe('Sem nome');

    // Movimentação legada reparada
    expect(sanitized.movements.length).toBe(1);
    expect(sanitized.movements[0].type).toBe('IN'); // tipo normalizado de forma segura
    expect(sanitized.movements[0].quantity).toBe(8.2);
    expect(sanitized.movements[0].document).toBe('S/DOC');

    // Configurações reparadas
    expect(sanitized.settings.companyName).toBe('Empresa Legada');
    expect(sanitized.settings.replenishFactor).toBeGreaterThanOrEqual(1);
  });
});
