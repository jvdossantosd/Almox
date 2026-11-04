import { describe, it, expect } from 'vitest';
import { useInventoryStore } from '../store/useInventoryStore';
import { UnitType } from '../types';

// Deterministic PRNG (Mulberry32) for reproducible monkey testing with fixed seed
function createRng(seed: number) {
  let s = seed | 0;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Monkey Test - Ações Aleatórias com Sementes Fixas', () => {
  const seeds = [10007, 424242, 987654];

  seeds.forEach((seed) => {
    it(`executa 250 ações aleatórias estressando a store com semente ${seed} sem corrupção de estado`, () => {
      const rng = createRng(seed);
      const units: UnitType[] = ['un', 'kg', 'm', 'L', 'cx', 'pç'];

      // Reset inicial da store
      useInventoryStore.getState().resetToExampleData();

      for (let step = 0; step < 250; step++) {
        const actionType = Math.floor(rng() * 10);
        const state = useInventoryStore.getState();

        try {
          switch (actionType) {
            case 0: {
              // Adicionar material com entradas variadas (incluindo hostis)
              const hostileCode = rng() < 0.2 ? `  MAT-${Math.floor(rng() * 10)}  ` : `MAT-${step}-${Math.floor(rng() * 1000)}`;
              const hostileName = rng() < 0.1 ? 'X'.repeat(500) : `Material Monkey ${step}`;
              const unit = units[Math.floor(rng() * units.length)] as UnitType;
              const stock = rng() < 0.2 ? -5 : Math.floor(rng() * 200);
              const min = rng() < 0.2 ? 0 : Math.floor(rng() * 50);

              state.addMaterial({
                code: hostileCode,
                name: hostileName,
                category: `Cat-${Math.floor(rng() * 5)}`,
                unit,
                initialStock: stock,
                minStock: min,
                unitCost: Math.floor(rng() * 100) + 0.5,
                location: 'Prateleira M',
                defaultSupplier: 'Fornecedor M',
              });
              break;
            }

            case 1: {
              // Adicionar movimentação aleatória (IN ou OUT)
              if (state.materials.length === 0) break;
              const mat = state.materials[Math.floor(rng() * state.materials.length)];
              const isOut = rng() > 0.5;
              const qty = rng() < 0.1 ? -10 : (rng() < 0.2 ? 1.5 : Math.floor(rng() * 50) + 1);

              state.addMovement({
                materialId: mat.id,
                date: new Date(Date.now() - Math.floor(rng() * 30) * 86400000).toISOString(),
                type: isOut ? 'OUT' : 'IN',
                quantity: qty,
                document: `DOC-${Math.floor(rng() * 1000)}`,
                counterparty: 'Monkey Tester',
                responsible: 'Robo QA',
                isAdjustment: false,
              });
              break;
            }

            case 2: {
              // Tentar excluir movimentação aleatória
              if (state.movements.length === 0) break;
              const mov = state.movements[Math.floor(rng() * state.movements.length)];
              state.deleteMovement(mov.id);
              break;
            }

            case 3: {
              // Ajuste de inventário físico
              if (state.materials.length === 0) break;
              const mat = state.materials[Math.floor(rng() * state.materials.length)];
              const realCount = Math.floor(rng() * 100);
              state.addInventoryAdjustment(mat.id, realCount, 'Auditor Monkey');
              break;
            }

            case 4: {
              // Atualizar estoque mínimo
              if (state.materials.length === 0) break;
              const mat = state.materials[Math.floor(rng() * state.materials.length)];
              const newMin = rng() < 0.1 ? -10 : Math.floor(rng() * 80);
              state.updateMinStock(mat.id, newMin);
              break;
            }

            case 5: {
              // Adicionar Solicitação de Compra
              if (state.materials.length === 0) break;
              const mat = state.materials[Math.floor(rng() * state.materials.length)];
              state.addPurchaseRequest({
                date: new Date().toISOString(),
                requester: 'Monkey Bot',
                department: 'Operações',
                priority: rng() > 0.5 ? 'Urgente' : 'Normal',
                desiredDate: new Date(Date.now() + 7 * 86400000).toISOString(),
                suggestedSupplier: 'Fornecedor Teste',
                justification: 'Reposição aleatória automatizada',
                status: 'Rascunho',
                items: [
                  {
                    materialId: mat.id,
                    quantity: Math.floor(rng() * 50) + 1,
                    estimatedUnitCost: 15.0,
                    notes: 'Item monkey',
                  },
                ],
              });
              break;
            }

            case 6: {
              // Alterar status de solicitação de compra (inclusive para Recebida)
              if (state.purchases.length === 0) break;
              const pur = state.purchases[Math.floor(rng() * state.purchases.length)];
              const statuses = ['Rascunho', 'Enviada', 'Aprovada', 'Comprada', 'Recebida', 'Cancelada'] as const;
              const nextStatus = statuses[Math.floor(rng() * statuses.length)];
              state.updatePurchaseStatus(pur.id, nextStatus, {
                autoGenerateMovements: rng() > 0.5,
                responsible: 'Recebimento Monkey',
              });
              break;
            }

            case 7: {
              // Duplicar solicitação de compra
              if (state.purchases.length === 0) break;
              const pur = state.purchases[Math.floor(rng() * state.purchases.length)];
              state.duplicatePurchaseRequest(pur.id);
              break;
            }

            case 8: {
              // Exportar e validar integridade do JSON
              const json = state.exportDataAsJSON();
              expect(typeof json).toBe('string');
              const parsed = JSON.parse(json);
              expect(Array.isArray(parsed.materials)).toBe(true);
              expect(Array.isArray(parsed.movements)).toBe(true);
              break;
            }

            case 9: {
              // Inativar ou reativar material
              if (state.materials.length === 0) break;
              const mat = state.materials[Math.floor(rng() * state.materials.length)];
              if (mat.active) {
                state.inactivateMaterial(mat.id);
              } else {
                state.reactivateMaterial(mat.id);
              }
              break;
            }
          }
        } catch (err) {
          // Erro inesperado capturado durante o monkey test
          throw new Error(`Falha no Monkey Test na etapa ${step} (semente ${seed}): ${err}`);
        }

        // Validação de invariantes ao final de cada iteração
        const cur = useInventoryStore.getState();
        expect(Array.isArray(cur.materials)).toBe(true);
        expect(Array.isArray(cur.movements)).toBe(true);
        expect(Array.isArray(cur.purchases)).toBe(true);
      }
    });
  });
});
