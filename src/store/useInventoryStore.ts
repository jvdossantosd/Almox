import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import {
  Material,
  Movement,
  PurchaseRequest,
  Settings,
  MaterialStockComputed,
} from '../types';
import {
  initialMaterials,
  initialMovements,
  initialPurchases,
  initialSettings,
} from '../data/initialData';
import {
  calculateCurrentStock,
  canPerformExit,
  computeMaterialStock,
  validateQuantityForUnit,
} from '../lib/calculations';

interface InventoryStoreState {
  materials: Material[];
  movements: Movement[];
  purchases: PurchaseRequest[];
  settings: Settings;

  // Feedback / Toasts
  activeToast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  hideToast: () => void;

  // Ações de Materiais
  addMaterial: (material: Omit<Material, 'id' | 'active'>) => string;
  updateMaterial: (id: string, updates: Partial<Material>) => void;
  updateMinStock: (id: string, newMin: number) => void;
  inactivateMaterial: (id: string) => { success: boolean; message: string };
  reactivateMaterial: (id: string) => void;

  // Ações de Movimentações
  addMovement: (
    data: Omit<Movement, 'id'>
  ) => { success: boolean; errorMessage?: string; id?: string };
  deleteMovement: (id: string) => void;
  addInventoryAdjustment: (
    materialId: string,
    realCount: number,
    responsible: string,
    document?: string,
    notes?: string
  ) => { success: boolean; message: string };

  // Ações de Solicitação de Compra
  addPurchaseRequest: (
    req: Omit<PurchaseRequest, 'id' | 'number'>
  ) => { id: string; number: string };
  updatePurchaseRequest: (id: string, updates: Partial<PurchaseRequest>) => void;
  duplicatePurchaseRequest: (id: string) => string;
  updatePurchaseStatus: (
    id: string,
    newStatus: PurchaseRequest['status'],
    autoReceiveOptions?: {
      autoGenerateMovements: boolean;
      responsible: string;
      document?: string;
    }
  ) => { success: boolean; message?: string };
  deletePurchaseRequest: (id: string) => void;

  // Configurações
  updateSettings: (updates: Partial<Settings>) => void;
  addCategory: (category: string) => void;
  addSupplier: (supplier: string) => void;

  // Dados e Backup
  exportDataAsJSON: () => string;
  importDataFromJSON: (jsonData: string) => { success: boolean; error?: string };
  resetToExampleData: () => void;
  clearAllData: () => void;
}

export const useInventoryStore = create<InventoryStoreState>()(
  persist(
    (set, get) => ({
      materials: initialMaterials,
      movements: initialMovements,
      purchases: initialPurchases,
      settings: initialSettings,
      activeToast: null,

      showToast: (message, type = 'success') => {
        set({ activeToast: { message, type } });
      },
      hideToast: () => {
        set({ activeToast: null });
      },

      addMaterial: (data) => {
        const id = `mat-${Date.now()}`;
        const newMaterial: Material = {
          ...data,
          id,
          active: true,
        };
        set((state) => ({
          materials: [...state.materials, newMaterial],
        }));
        get().showToast(`Material "${data.name}" cadastrado com sucesso!`);
        return id;
      },

      updateMaterial: (id, updates) => {
        set((state) => ({
          materials: state.materials.map((m) =>
            m.id === id ? { ...m, ...updates } : m
          ),
        }));
        get().showToast('Material atualizado com sucesso.');
      },

      updateMinStock: (id, newMin) => {
        set((state) => ({
          materials: state.materials.map((m) =>
            m.id === id ? { ...m, minStock: Math.max(0, newMin) } : m
          ),
        }));
        get().showToast('Estoque mínimo atualizado com sucesso.');
      },

      inactivateMaterial: (id) => {
        const hasMovements = get().movements.some((m) => m.materialId === id);
        if (hasMovements) {
          // Inativa o material preservando histórico conforme regra de negócio
          set((state) => ({
            materials: state.materials.map((m) =>
              m.id === id ? { ...m, active: false } : m
            ),
          }));
          get().showToast('Material inativado com sucesso (histórico preservado).', 'info');
          return { success: true, message: 'Material inativado pois possui histórico de movimentações.' };
        } else {
          // Pode ser excluído fisicamente pois não tem movimentações
          set((state) => ({
            materials: state.materials.filter((m) => m.id !== id),
          }));
          get().showToast('Material excluído permanentemente.');
          return { success: true, message: 'Material removido.' };
        }
      },

      reactivateMaterial: (id) => {
        set((state) => ({
          materials: state.materials.map((m) =>
            m.id === id ? { ...m, active: true } : m
          ),
        }));
        get().showToast('Material reativado com sucesso.');
      },

      addMovement: (data) => {
        const { materials, movements, settings } = get();
        const material = materials.find((m) => m.id === data.materialId);

        if (!material) {
          return { success: false, errorMessage: 'Material não encontrado.' };
        }

        // Validação de formato da unidade
        const unitValidation = validateQuantityForUnit(data.quantity, material.unit);
        if (!unitValidation.valid) {
          return { success: false, errorMessage: unitValidation.message };
        }

        // Se for saída, validar saldo suficiente
        if (data.type === 'OUT') {
          const currentStock = calculateCurrentStock(
            material.initialStock,
            movements.filter((m) => m.materialId === material.id)
          );
          const exitCheck = canPerformExit(
            currentStock,
            data.quantity,
            settings.allowNegativeStock
          );
          if (!exitCheck.allowed) {
            return { success: false, errorMessage: exitCheck.errorMessage };
          }
        }

        const id = `mov-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const newMovement: Movement = {
          ...data,
          id,
        };

        set((state) => ({
          movements: [newMovement, ...state.movements],
        }));

        const actionText = data.type === 'IN' ? 'Entrada' : 'Saída';
        get().showToast(`${actionText} de ${data.quantity} ${material.unit} registrada com sucesso!`);
        return { success: true, id };
      },

      deleteMovement: (id) => {
        set((state) => ({
          movements: state.movements.filter((m) => m.id !== id),
        }));
        get().showToast('Movimentação excluída e saldos recalculados.', 'info');
      },

      addInventoryAdjustment: (materialId, realCount, responsible, document = 'BALANCO', notes) => {
        const { materials, movements } = get();
        const material = materials.find((m) => m.id === materialId);
        if (!material) {
          return { success: false, message: 'Material não encontrado.' };
        }

        const currentStock = calculateCurrentStock(
          material.initialStock,
          movements.filter((m) => m.materialId === materialId)
        );

        const diff = realCount - currentStock;

        if (diff === 0) {
          get().showToast('A contagem real é idêntica ao saldo do sistema. Nenhum ajuste necessário.', 'info');
          return { success: true, message: 'Sem diferença.' };
        }

        if (diff > 0) {
          // Entrada de ajuste
          get().addMovement({
            date: new Date().toISOString(),
            type: 'IN',
            isAdjustment: true,
            materialId,
            quantity: diff,
            document: document || 'AJUSTE-INV',
            counterparty: 'Ajuste de Inventário (Sobra)',
            responsible,
            notes: notes || `Ajuste de inventário: contagem real ${realCount}, anterior ${currentStock}`,
          });
        } else {
          // Saída de ajuste
          get().addMovement({
            date: new Date().toISOString(),
            type: 'OUT',
            isAdjustment: true,
            materialId,
            quantity: Math.abs(diff),
            document: document || 'AJUSTE-INV',
            counterparty: 'Ajuste de Inventário (Perda/Falta)',
            responsible,
            notes: notes || `Ajuste de inventário: contagem real ${realCount}, anterior ${currentStock}`,
          });
        }

        get().showToast(`Inventário ajustado com sucesso para o saldo ${realCount} ${material.unit}!`);
        return { success: true, message: 'Ajuste realizado.' };
      },

      addPurchaseRequest: (data) => {
        const { purchases } = get();
        // Gerar próximo número sequencial: SC-0001, SC-0002...
        const numbers = purchases
          .map((p) => {
            const match = p.number.match(/SC-(\d+)/);
            return match ? parseInt(match[1], 10) : 0;
          })
          .filter((n) => !isNaN(n));
        const maxNumber = numbers.length > 0 ? Math.max(...numbers) : 0;
        const nextNumber = `SC-${String(maxNumber + 1).padStart(4, '0')}`;

        const id = `pur-${Date.now()}`;
        const newPurchase: PurchaseRequest = {
          ...data,
          id,
          number: nextNumber,
        };

        set((state) => ({
          purchases: [newPurchase, ...state.purchases],
        }));

        get().showToast(`Solicitação de compra ${nextNumber} criada com sucesso!`);
        return { id, number: nextNumber };
      },

      updatePurchaseRequest: (id, updates) => {
        set((state) => ({
          purchases: state.purchases.map((p) =>
            p.id === id ? { ...p, ...updates } : p
          ),
        }));
        get().showToast('Solicitação de compra atualizada.');
      },

      duplicatePurchaseRequest: (id) => {
        const { purchases } = get();
        const original = purchases.find((p) => p.id === id);
        if (!original) return '';

        const numbers = purchases
          .map((p) => {
            const match = p.number.match(/SC-(\d+)/);
            return match ? parseInt(match[1], 10) : 0;
          })
          .filter((n) => !isNaN(n));
        const maxNumber = numbers.length > 0 ? Math.max(...numbers) : 0;
        const nextNumber = `SC-${String(maxNumber + 1).padStart(4, '0')}`;

        const newId = `pur-${Date.now()}`;
        const duplicated: PurchaseRequest = {
          ...original,
          id: newId,
          number: nextNumber,
          date: new Date().toISOString(),
          status: 'Rascunho',
          justification: `Cópia de ${original.number}: ${original.justification}`,
        };

        set((state) => ({
          purchases: [duplicated, ...state.purchases],
        }));

        get().showToast(`Solicitação duplicada como ${nextNumber}!`);
        return newId;
      },

      updatePurchaseStatus: (id, newStatus, autoReceiveOptions) => {
        const { purchases, materials } = get();
        const purchase = purchases.find((p) => p.id === id);
        if (!purchase) return { success: false, message: 'Solicitação não encontrada.' };

        // Atualiza status
        set((state) => ({
          purchases: state.purchases.map((p) =>
            p.id === id ? { ...p, status: newStatus } : p
          ),
        }));

        // Se marcado como "Recebida" e o usuário optou por lançar entradas automáticas
        if (newStatus === 'Recebida' && autoReceiveOptions?.autoGenerateMovements) {
          const resp = autoReceiveOptions.responsible || purchase.requester || 'Recebimento';
          const doc = autoReceiveOptions.document || purchase.number;

          purchase.items.forEach((item) => {
            const mat = materials.find((m) => m.id === item.materialId);
            if (mat && item.quantity > 0) {
              get().addMovement({
                date: new Date().toISOString(),
                type: 'IN',
                isAdjustment: false,
                materialId: item.materialId,
                quantity: item.quantity,
                document: doc,
                counterparty: purchase.suggestedSupplier || 'Fornecedor da Solicitação',
                responsible: resp,
                notes: `Entrada automática referente à solicitação de compra ${purchase.number}`,
              });
            }
          });

          get().showToast(
            `Solicitação ${purchase.number} recebida e entradas geradas automaticamente no estoque!`,
            'success'
          );
        } else {
          get().showToast(`Status da solicitação ${purchase.number} alterado para "${newStatus}".`);
        }

        return { success: true };
      },

      deletePurchaseRequest: (id) => {
        set((state) => ({
          purchases: state.purchases.filter((p) => p.id !== id),
        }));
        get().showToast('Solicitação de compra removida.');
      },

      updateSettings: (updates) => {
        set((state) => ({
          settings: { ...state.settings, ...updates },
        }));
        get().showToast('Configurações salvas com sucesso.');
      },

      addCategory: (category) => {
        const trimmed = category.trim();
        if (!trimmed) return;
        set((state) => {
          if (state.settings.categories.includes(trimmed)) return state;
          return {
            settings: {
              ...state.settings,
              categories: [...state.settings.categories, trimmed].sort(),
            },
          };
        });
        get().showToast(`Categoria "${trimmed}" adicionada.`);
      },

      addSupplier: (supplier) => {
        const trimmed = supplier.trim();
        if (!trimmed) return;
        set((state) => {
          if (state.settings.suppliers.includes(trimmed)) return state;
          return {
            settings: {
              ...state.settings,
              suppliers: [...state.settings.suppliers, trimmed].sort(),
            },
          };
        });
        get().showToast(`Fornecedor "${trimmed}" adicionado.`);
      },

      exportDataAsJSON: () => {
        const { materials, movements, purchases, settings } = get();
        const exportObj = {
          version: '1.0',
          exportedAt: new Date().toISOString(),
          materials,
          movements,
          purchases,
          settings,
        };
        return JSON.stringify(exportObj, null, 2);
      },

      importDataFromJSON: (jsonData) => {
        try {
          const parsed = JSON.parse(jsonData);
          if (!parsed.materials || !Array.isArray(parsed.materials)) {
            return { success: false, error: 'Arquivo JSON inválido: materiais não encontrados.' };
          }
          set({
            materials: parsed.materials || [],
            movements: parsed.movements || [],
            purchases: parsed.purchases || [],
            settings: parsed.settings || initialSettings,
          });
          get().showToast('Backup restaurado com sucesso!', 'success');
          return { success: true };
        } catch (err: any) {
          return { success: false, error: err.message || 'Falha ao processar arquivo JSON.' };
        }
      },

      resetToExampleData: () => {
        set({
          materials: initialMaterials,
          movements: initialMovements,
          purchases: initialPurchases,
          settings: initialSettings,
        });
        get().showToast('Dados de exemplo restaurados com sucesso!', 'info');
      },

      clearAllData: () => {
        set({
          materials: [],
          movements: [],
          purchases: [],
        });
        get().showToast('Todos os dados foram apagados.', 'info');
      },
    }),
    {
      name: 'estoque-lite-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

/**
 * Seletor auxiliar para obter a lista computada de materiais ativos
 */
export function useComputedMaterials(periodFilter?: { startDate?: Date; endDate?: Date }): MaterialStockComputed[] {
  const materials = useInventoryStore((state) => state.materials);
  const movements = useInventoryStore((state) => state.movements);
  const replenishFactor = useInventoryStore((state) => state.settings.replenishFactor);

  return materials
    .filter((m) => m.active)
    .map((m) => computeMaterialStock(m, movements, replenishFactor, periodFilter));
}
