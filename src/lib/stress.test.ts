import { describe, it, expect } from 'vitest';
import { Material, Movement, UnitType } from '../types';
import { computeAllMaterialsStock } from './calculations';

describe('Dados de Estresse e Alta Volumetria (5.000 Materiais x 100.000 Movimentações)', () => {
  it('processa 5.000 materiais e 100.000 movimentações em menos de 2 segundos', () => {
    const units: UnitType[] = ['un', 'kg', 'm', 'L', 'cx', 'pç'];
    const materials: Material[] = [];

    // Gerar 5.000 materiais
    for (let i = 0; i < 5000; i++) {
      materials.push({
        id: `mat-stress-${i}`,
        code: `COD-${String(i).padStart(5, '0')}`,
        name: `Material Corporativo de Alta Demanda ${i}`,
        category: `Categoria ${(i % 25) + 1}`,
        unit: units[i % units.length] as UnitType,
        initialStock: 100 + (i % 50),
        minStock: 20 + (i % 30),
        unitCost: 5.5 + (i % 100),
        location: `Prateleira ${(i % 50) + 1}`,
        defaultSupplier: `Fornecedor ${(i % 15) + 1}`,
        active: true,
      });
    }

    // Gerar 100.000 movimentações
    const movements: Movement[] = [];
    const baseDate = new Date('2026-01-01T00:00:00Z').getTime();

    for (let j = 0; j < 100000; j++) {
      const matIndex = j % 5000;
      const isEntry = j % 3 === 0; // 1 entrada para cada 2 saídas
      const movDate = new Date(baseDate + (j % 300) * 86400000).toISOString();

      movements.push({
        id: `mov-stress-${j}`,
        materialId: `mat-stress-${matIndex}`,
        type: isEntry ? 'IN' : 'OUT',
        quantity: isEntry ? 10 : 3,
        date: movDate,
        document: `NF-${j}`,
        counterparty: isEntry ? 'Fornecedor A' : 'Setor B',
        responsible: 'Operador Estresse',
        isAdjustment: false,
      });
    }

    const t0 = performance.now();
    const computed = computeAllMaterialsStock(materials, movements, 2);
    const duration = performance.now() - t0;

    console.log(`[STRESS BENCHMARK] 5.000 materiais x 100.000 movimentações calculados em: ${duration.toFixed(2)} ms`);

    expect(computed.length).toBe(5000);
    // Meta: abrir / computar em menos de 2s (2000 ms)
    expect(duration).toBeLessThan(2000);

    // Testar filtro e busca rápida sobre os 5.000 itens (Meta: filtrar em menos de 200 ms)
    const tFilter0 = performance.now();
    const query = 'Categoria 5';
    const filtered = computed.filter(
      (c) =>
        c.material.category.includes(query) ||
        c.material.name.includes(query) ||
        c.material.code.includes(query)
    );
    const filterDuration = performance.now() - tFilter0;

    console.log(`[FILTER BENCHMARK] Filtragem de 5.000 materiais concluída em: ${filterDuration.toFixed(2)} ms`);
    expect(filterDuration).toBeLessThan(200);
    expect(filtered.length).toBeGreaterThan(0);
  });
});
