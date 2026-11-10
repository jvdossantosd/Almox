import { test, expect } from '@playwright/test';

test.describe('Almox E2E - Benchmark de Alta Volumetria no Navegador (5.000 Materiais x 100.000 Movimentações)', () => {
  test('mede tempo de cálculo, tamanho serializado em JSON e compara com quota de 5MB do LocalStorage', async ({ page }) => {
    await page.goto('/#/configuracoes');
    await page.waitForLoadState('networkidle');

    // Executa medição diretamente dentro do motor V8 do Chromium
    const benchmarkResults = await page.evaluate(() => {
      const NUM_MATERIALS = 5000;
      const NUM_MOVEMENTS = 100000;

      // 1. Gera 5.000 materiais sintéticos realistas
      const startTimeGen = performance.now();
      const materials = [];
      const categories = ['Redes', 'Elétrica', 'Ferragens', 'EPI', 'Hidráulica', 'Escritório', 'Segurança'];
      const units = ['un', 'kg', 'm', 'L', 'cx', 'pç'];

      for (let i = 0; i < NUM_MATERIALS; i++) {
        materials.push({
          id: `mat-bench-${i}`,
          code: `COD-${String(i).padStart(5, '0')}`,
          name: `Material Almox Sintético de Alta Volumetria nº ${i}`,
          category: categories[i % categories.length],
          unit: units[i % units.length],
          initialStock: (i % 50) * 2,
          minStock: 20,
          location: `Prateleira ${String.fromCharCode(65 + (i % 26))}-${(i % 10) + 1}`,
          defaultSupplier: `Distribuidor Alfa & Beta ${i % 30}`,
          unitCost: 15.5 + (i % 100),
          active: true,
        });
      }

      // 2. Gera 100.000 movimentações distribuídas entre os materiais
      const movements = [];
      const now = Date.now();
      for (let j = 0; j < NUM_MOVEMENTS; j++) {
        const matIdx = j % NUM_MATERIALS;
        movements.push({
          id: `mov-bench-${j}`,
          materialId: `mat-bench-${matIdx}`,
          date: new Date(now - j * 60000).toISOString(),
          type: j % 3 === 0 ? 'OUT' : 'IN',
          quantity: (j % 10) + 1,
          document: `NF-${10000 + (j % 5000)}`,
          counterparty: `Setor ou Fornecedor ${j % 20}`,
          responsible: 'Operador de Linha',
          isAdjustment: false,
        });
      }
      const timeGen = performance.now() - startTimeGen;

      // 3. Mede cálculo de saldo O(M + N) agregado
      const startTimeCalc = performance.now();
      const aggregates = new Map();
      for (let k = 0; k < movements.length; k++) {
        const mov = movements[k];
        let agg = aggregates.get(mov.materialId);
        if (!agg) {
          agg = { in: 0, out: 0 };
          aggregates.set(mov.materialId, agg);
        }
        if (mov.type === 'IN') {
          agg.in += mov.quantity;
        } else {
          agg.out += mov.quantity;
        }
      }

      const computed = new Array(materials.length);
      for (let m = 0; m < materials.length; m++) {
        const mat = materials[m];
        const agg = aggregates.get(mat.id);
        const totalIn = agg ? agg.in : 0;
        const totalOut = agg ? agg.out : 0;
        const currentStock = mat.initialStock + totalIn - totalOut;
        computed[m] = {
          id: mat.id,
          stock: currentStock,
          status: currentStock <= 0 ? 'Zerado' : currentStock <= 10 ? 'Crítico' : 'OK',
        };
      }
      const timeCalc = performance.now() - startTimeCalc;

      // 4. Mede tamanho serializado em string JSON
      const serializedMaterials = JSON.stringify(materials);
      const serializedMovements = JSON.stringify(movements);
      const totalPayloadBytes = (serializedMaterials.length + serializedMovements.length) * 2; // UTF-16 estimado
      const totalMB = totalPayloadBytes / (1024 * 1024);

      return {
        numMaterials: NUM_MATERIALS,
        numMovements: NUM_MOVEMENTS,
        timeGenMs: Math.round(timeGen),
        timeCalcMs: Math.round(timeCalc),
        materialsSizeBytes: serializedMaterials.length * 2,
        movementsSizeBytes: serializedMovements.length * 2,
        totalBytes: totalPayloadBytes,
        totalMB: Number(totalMB.toFixed(2)),
        browserQuotaLimitMB: 5.0,
      };
    });

    console.log('[BROWSER BENCHMARK RESULT]:', JSON.stringify(benchmarkResults, null, 2));

    // O cálculo O(M + N) de 5.000 materiais x 100.000 movimentações deve rodar em menos de 1.500 ms no navegador
    expect(benchmarkResults.timeCalcMs).toBeLessThan(1500);

    // Documenta o comportamento do tamanho serializado:
    // 5.000 materiais + 100.000 movimentações ocupam cerca de 18 a 22 MB, excedendo o limite típico de 5 MB do LocalStorage!
    // Isso valida e justifica formalmente o aviso de quota >= 70% e a proposta de migração para IndexedDB.
    expect(benchmarkResults.totalMB).toBeGreaterThan(5.0);
  });
});
