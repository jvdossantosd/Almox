import { useMemo } from 'react';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import {
  Material,
  Movement,
  PurchaseRequest,
  Settings,
  MaterialStockComputed,
  AuditEntry,
} from '../types';
import {
  initialMaterials,
  initialMovements,
  initialPurchases,
  initialSettings,
  initialAuditLogs,
} from '../data/initialData';
import {
  calculateCurrentStock,
  canPerformExit,
  canDeleteMovement,
  computeAllMaterialsStock,
  validateQuantityForUnit,
  roundPrecision,
} from '../lib/calculations';
import {
  createResilientStorage,
  validateAndSanitizeStoredState,
  recordDiagnosticError,
} from '../lib/storage';

interface InventoryStoreState {
  materials: Material[];
  movements: Movement[];
  purchases: PurchaseRequest[];
  settings: Settings;
  auditLogs: AuditEntry[];

  // Feedback / Toasts
  activeToast: {
    message: string;
    type: 'success' | 'error' | 'info';
    onUndo?: () => void;
    undoLabel?: string;
  } | null;
  showToast: (
    message: string,
    type?: 'success' | 'error' | 'info',
    onUndo?: () => void,
    undoLabel?: string
  ) => void;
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
  addBatchMovements: (
    items: Array<Omit<Movement, 'id'>>
  ) => { success: boolean; count: number; errorMessage?: string };
  deleteMovement: (id: string) => { success: boolean; message?: string };
  addInventoryAdjustment: (
    materialId: string,
    realCount: number,
    responsible: string,
    document?: string,
    notes?: string,
    date?: string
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

  // Trilha de Auditoria
  addAuditEntry: (entry: Omit<AuditEntry, 'id' | 'timestamp'>) => void;
  clearAuditLogs: () => void;
}

export const useInventoryStore = create<InventoryStoreState>()(
  persist(
    (set, get) => ({
      materials: initialMaterials,
      movements: initialMovements,
      purchases: initialPurchases,
      settings: initialSettings,
      auditLogs: initialAuditLogs,
      activeToast: null,

      showToast: (message, type = 'success', onUndo, undoLabel = 'Desfazer') => {
        set({ activeToast: { message, type, onUndo, undoLabel } });
      },
      hideToast: () => {
        set({ activeToast: null });
      },

      addMaterial: (data) => {
        const normalizedCode = data.code.trim().toUpperCase();
        const existing = get().materials.find(
          (m) => m.code.trim().toUpperCase() === normalizedCode
        );
        if (existing) {
          get().showToast(
            `Código "${data.code}" já cadastrado para o material "${existing.name}".`,
            'error'
          );
          return '';
        }

        const id = `mat-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const newMaterial: Material = {
          ...data,
          code: data.code.trim(),
          name: data.name.trim(),
          id,
          initialStock: roundPrecision(data.initialStock),
          minStock: roundPrecision(data.minStock),
          unitCost: roundPrecision(data.unitCost, 2),
          active: true,
        };
        set((state) => ({
          materials: [...state.materials, newMaterial],
        }));
        get().addAuditEntry({
          action: 'CADASTRO',
          entity: 'MATERIAL',
          entityId: id,
          description: `Cadastro do material "${data.name}" (${data.code})`,
          responsible: 'Almoxarife',
          details: `Estoque inicial: ${data.initialStock} ${data.unit}, Mínimo: ${data.minStock}`,
        });
        get().showToast(`Material "${data.name}" cadastrado com sucesso!`);
        return id;
      },

      updateMaterial: (id, updates) => {
        if (updates.code) {
          const normalizedCode = updates.code.trim().toUpperCase();
          const existing = get().materials.find(
            (m) => m.id !== id && m.code.trim().toUpperCase() === normalizedCode
          );
          if (existing) {
            get().showToast(
              `Código "${updates.code}" já está em uso pelo material "${existing.name}".`,
              'error'
            );
            return;
          }
        }

        set((state) => ({
          materials: state.materials.map((m) =>
            m.id === id
              ? {
                  ...m,
                  ...updates,
                  code: updates.code ? updates.code.trim() : m.code,
                  name: updates.name ? updates.name.trim() : m.name,
                  minStock: updates.minStock !== undefined ? roundPrecision(updates.minStock) : m.minStock,
                  unitCost: updates.unitCost !== undefined ? roundPrecision(updates.unitCost, 2) : m.unitCost,
                }
              : m
          ),
        }));
        get().showToast('Material atualizado com sucesso.');
      },

      updateMinStock: (id, newMin) => {
        const rounded = roundPrecision(Math.max(0, newMin));
        set((state) => ({
          materials: state.materials.map((m) =>
            m.id === id ? { ...m, minStock: rounded } : m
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

        const quantity = roundPrecision(data.quantity);

        // Validação de formato da unidade
        const unitValidation = validateQuantityForUnit(quantity, material.unit);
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
            quantity,
            settings.allowNegativeStock
          );
          if (!exitCheck.allowed) {
            return { success: false, errorMessage: exitCheck.errorMessage };
          }
        }

        const id = `mov-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const newMovement: Movement = {
          ...data,
          quantity,
          id,
        };

        set((state) => ({
          movements: [newMovement, ...state.movements],
        }));

        const undoAdd = () => {
          set((state) => ({
            movements: state.movements.filter((m) => m.id !== id),
          }));
          get().showToast('Lançamento desfeito.', 'info');
        };

        const actionText = data.type === 'IN' ? 'Entrada' : 'Saída';
        get().addAuditEntry({
          action: data.type === 'IN' ? 'ENTRADA' : 'SAIDA',
          entity: 'MOVIMENTACAO',
          entityId: id,
          description: `${actionText} de ${quantity} ${material.unit} (${data.document})`,
          responsible: data.responsible,
          details: `Material: ${material.name} - Contraparte: ${data.counterparty}`,
        });
        get().showToast(
          `${actionText} de ${quantity} ${material.unit} registrada com sucesso!`,
          'success',
          undoAdd,
          'Desfazer'
        );
        return { success: true, id };
      },

      addBatchMovements: (items) => {
        const { materials, movements, settings } = get();
        if (items.length === 0) return { success: false, count: 0, errorMessage: 'Nenhum item informado.' };

        const newMovs: Movement[] = [];
        const runningMovements = [...movements];

        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          const mat = materials.find((m) => m.id === item.materialId);
          if (!mat) return { success: false, count: 0, errorMessage: `Material da linha ${i + 1} não encontrado.` };

          const qty = roundPrecision(item.quantity);
          if (qty <= 0 || isNaN(qty)) {
            return { success: false, count: 0, errorMessage: `Quantidade inválida na linha ${i + 1}.` };
          }

          const unitValid = validateQuantityForUnit(qty, mat.unit);
          if (!unitValid.valid) {
            return { success: false, count: 0, errorMessage: `Linha ${i + 1}: ${unitValid.message}` };
          }

          if (item.type === 'OUT' && !item.isAdjustment) {
            const curStock = calculateCurrentStock(
              mat.initialStock,
              runningMovements.filter((m) => m.materialId === mat.id)
            );
            const check = canPerformExit(
              curStock,
              qty,
              settings.allowNegativeStock
            );
            if (!check.allowed) {
              return { success: false, count: 0, errorMessage: `Linha ${i + 1}: ${check.errorMessage}` };
            }
          }

          const newMov: Movement = {
            ...item,
            quantity: qty,
            id: `mov-${Date.now()}-${i}-${Math.floor(Math.random() * 1000)}`,
          };
          newMovs.push(newMov);
          runningMovements.unshift(newMov);
        }

        const insertedIds = new Set(newMovs.map((m) => m.id));
        const undoBatch = () => {
          set((state) => ({
            movements: state.movements.filter((m) => !insertedIds.has(m.id)),
          }));
          get().showToast('Lote de lançamentos desfeito com sucesso.', 'info');
        };

        set((state) => ({
          movements: [...newMovs, ...state.movements],
        }));

        get().showToast(
          `${newMovs.length} movimentações lançadas em lote com sucesso!`,
          'success',
          undoBatch,
          'Desfazer'
        );
        return { success: true, count: newMovs.length };
      },

      deleteMovement: (id) => {
        const { movements, materials, settings } = get();
        const movementToDelete = movements.find((m) => m.id === id);
        if (!movementToDelete) return { success: false, message: 'Movimentação não encontrada.' };

        const check = canDeleteMovement(id, movements, materials, settings.allowNegativeStock);
        if (!check.allowed) {
          get().showToast(check.message || 'Exclusão bloqueada para preservar a integridade do estoque.', 'error');
          return { success: false, message: check.message };
        }

        const deletedCopy = { ...movementToDelete };
        const undoDelete = () => {
          set((state) => ({
            movements: [deletedCopy, ...state.movements],
          }));
          get().showToast('Movimentação restaurada com sucesso!', 'success');
        };

        set((state) => ({
          movements: state.movements.filter((m) => m.id !== id),
        }));
        get().addAuditEntry({
          action: 'EXCLUSAO',
          entity: 'MOVIMENTACAO',
          entityId: id,
          description: `Exclusão de movimentação (${movementToDelete.document})`,
          responsible: movementToDelete.responsible || 'Almoxarife',
          details: `Qtd: ${movementToDelete.quantity}, Tipo: ${movementToDelete.type}`,
        });
        get().showToast('Movimentação excluída e saldos recalculados.', 'info', undoDelete, 'Desfazer');
        return { success: true };
      },

      addInventoryAdjustment: (materialId, realCount, responsible, document = 'BALANCO', notes, date) => {
        if (realCount < 0 || isNaN(realCount)) {
          get().showToast('A contagem física real não pode ser negativa.', 'error');
          return { success: false, message: 'Contagem não pode ser negativa.' };
        }

        const { materials, movements } = get();
        const material = materials.find((m) => m.id === materialId);
        if (!material) {
          return { success: false, message: 'Material não encontrado.' };
        }

        const safeRealCount = roundPrecision(realCount);
        const currentStock = calculateCurrentStock(
          material.initialStock,
          movements.filter((m) => m.materialId === materialId)
        );

        const diff = roundPrecision(safeRealCount - currentStock);

        if (Math.abs(diff) < 1e-6) {
          get().showToast('A contagem real é idêntica ao saldo do sistema. Nenhum ajuste necessário.', 'info');
          return { success: true, message: 'Sem diferença.' };
        }

        const movDate = date || new Date().toISOString();

        if (diff > 0) {
          // Entrada de ajuste
          get().addMovement({
            date: movDate,
            type: 'IN',
            isAdjustment: true,
            materialId,
            quantity: diff,
            document: document || 'AJUSTE-INV',
            counterparty: 'Ajuste de Inventário (Sobra)',
            responsible,
            notes: notes || `Ajuste de inventário: contagem real ${safeRealCount}, anterior ${currentStock}`,
          });
        } else {
          // Saída de ajuste
          get().addMovement({
            date: movDate,
            type: 'OUT',
            isAdjustment: true,
            materialId,
            quantity: Math.abs(diff),
            document: document || 'AJUSTE-INV',
            counterparty: 'Ajuste de Inventário (Perda/Falta)',
            responsible,
            notes: notes || `Ajuste de inventário: contagem real ${safeRealCount}, anterior ${currentStock}`,
          });
        }

        get().addAuditEntry({
          action: 'AJUSTE',
          entity: 'MATERIAL',
          entityId: materialId,
          description: `Ajuste de inventário físico: contagem real ${safeRealCount} ${material.unit}`,
          responsible,
          details: `Diferença: ${diff > 0 ? `+${diff}` : diff} ${material.unit} (Doc: ${document || 'AJUSTE-INV'})`,
        });

        get().showToast(`Inventário ajustado com sucesso para o saldo ${safeRealCount} ${material.unit}!`);
        return { success: true, message: 'Ajuste realizado.' };
      },

      addPurchaseRequest: (data) => {
        const { purchases, settings } = get();
        // Gerar próximo número sequencial estritamente crescente sem reutilizar excluídos
        const numbers = purchases
          .map((p) => {
            const match = p.number.match(/SC-(\d+)/);
            return match ? parseInt(match[1], 10) : 0;
          })
          .filter((n) => !isNaN(n));
        const maxNumber = Math.max(settings.lastPurchaseSequenceNumber || 0, ...numbers, 0);
        const nextSequence = maxNumber + 1;
        const nextNumber = `SC-${String(nextSequence).padStart(4, '0')}`;

        const id = `pur-${Date.now()}`;
        const newPurchase: PurchaseRequest = {
          ...data,
          id,
          number: nextNumber,
          movementsGenerated: false,
        };

        set((state) => ({
          purchases: [newPurchase, ...state.purchases],
          settings: {
            ...state.settings,
            lastPurchaseSequenceNumber: nextSequence,
          },
        }));

        get().addAuditEntry({
          action: 'CADASTRO',
          entity: 'SOLICITACAO',
          entityId: id,
          description: `Solicitação de compra ${nextNumber} criada`,
          responsible: data.requester || 'Carlos Almoxarife',
          details: `Prioridade: ${data.priority}, Itens: ${data.items.length}`,
        });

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
        const { purchases, settings } = get();
        const original = purchases.find((p) => p.id === id);
        if (!original) return '';

        const numbers = purchases
          .map((p) => {
            const match = p.number.match(/SC-(\d+)/);
            return match ? parseInt(match[1], 10) : 0;
          })
          .filter((n) => !isNaN(n));
        const maxNumber = Math.max(settings.lastPurchaseSequenceNumber || 0, ...numbers, 0);
        const nextSequence = maxNumber + 1;
        const nextNumber = `SC-${String(nextSequence).padStart(4, '0')}`;

        const newId = `pur-${Date.now()}`;
        const duplicated: PurchaseRequest = {
          ...original,
          id: newId,
          number: nextNumber,
          date: new Date().toISOString(),
          status: 'Rascunho',
          movementsGenerated: false,
          receivedAt: undefined,
          justification: `Cópia de ${original.number}: ${original.justification}`,
        };

        set((state) => ({
          purchases: [duplicated, ...state.purchases],
          settings: {
            ...state.settings,
            lastPurchaseSequenceNumber: nextSequence,
          },
        }));

        get().showToast(`Solicitação duplicada como ${nextNumber}!`);
        return newId;
      },

      updatePurchaseStatus: (id, newStatus, autoReceiveOptions) => {
        const { purchases, materials } = get();
        const purchase = purchases.find((p) => p.id === id);
        if (!purchase) return { success: false, message: 'Solicitação não encontrada.' };

        // Se marcado como "Recebida" e o usuário optou por lançar entradas automáticas
        if (newStatus === 'Recebida' && autoReceiveOptions?.autoGenerateMovements) {
          if (purchase.movementsGenerated) {
            // Prevenção de duplicidade: entradas já foram lançadas anteriormente para esta SC
            set((state) => ({
              purchases: state.purchases.map((p) =>
                p.id === id ? { ...p, status: newStatus } : p
              ),
            }));
            get().showToast(
              `Solicitação ${purchase.number} marcada como Recebida (entradas já haviam sido geradas anteriormente).`,
              'info'
            );
            return { success: true };
          }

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

          set((state) => ({
            purchases: state.purchases.map((p) =>
              p.id === id
                ? {
                    ...p,
                    status: newStatus,
                    movementsGenerated: true,
                    receivedAt: new Date().toISOString(),
                  }
                : p
            ),
          }));

          get().showToast(
            `Solicitação ${purchase.number} recebida e entradas geradas automaticamente no estoque!`,
            'success'
          );
        } else {
          set((state) => ({
            purchases: state.purchases.map((p) =>
              p.id === id ? { ...p, status: newStatus } : p
            ),
          }));
          get().showToast(`Status da solicitação ${purchase.number} alterado para "${newStatus}".`);
        }

        get().addAuditEntry({
          action: 'STATUS_SC',
          entity: 'SOLICITACAO',
          entityId: id,
          description: `Solicitação ${purchase.number} alterada para status "${newStatus}"`,
          responsible: autoReceiveOptions?.responsible || purchase.requester || 'Gestor',
        });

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
          version: '1.1',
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
            return { success: false, error: 'Arquivo JSON inválido: lista de materiais não encontrada ou formato incompatível.' };
          }
          const sanitized = validateAndSanitizeStoredState(parsed);
          set({
            materials: sanitized.materials,
            movements: sanitized.movements,
            purchases: sanitized.purchases,
            settings: sanitized.settings,
            auditLogs: sanitized.auditLogs,
          });
          get().showToast('Backup restaurado e validado com sucesso!', 'success');
          return { success: true };
        } catch (err: unknown) {
          const errorMsg = err instanceof Error ? err.message : 'Falha ao processar arquivo JSON.';
          return { success: false, error: errorMsg };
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

      addAuditEntry: (entry) => {
        const newEntry: AuditEntry = {
          ...entry,
          id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          timestamp: new Date().toISOString(),
        };
        set((state) => ({
          auditLogs: [newEntry, ...(state.auditLogs || [])].slice(0, 500),
        }));
      },

      clearAuditLogs: () => {
        set({ auditLogs: [] });
        get().showToast('Trilha de auditoria limpa.', 'info');
      },
    }),
    {
      name: 'estoque-lite-storage',
      version: 1,
      migrate: (persistedState: unknown) => {
        return validateAndSanitizeStoredState(persistedState);
      },
      storage: createJSONStorage(() =>
        createResilientStorage(typeof window !== 'undefined' ? window.localStorage : undefined)
      ),
    }
  )
);

// Sincronização multi-abas e observabilidade de quota
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === 'estoque-lite-storage') {
      try {
        useInventoryStore.persist.rehydrate();
      } catch (err) {
        recordDiagnosticError(err, 'Storage.multiTabRehydrate');
      }
    }
  });

  window.addEventListener('almox-storage-quota-exceeded', () => {
    useInventoryStore.getState().showToast(
      'Limite de armazenamento do navegador atingido! Exporte um backup em Configurações.',
      'error'
    );
  });
}

/**
 * Seletor auxiliar memoizado e de alta performance para obter a lista computada de materiais ativos
 */
export function useComputedMaterials(periodFilter?: { startDate?: Date; endDate?: Date }): MaterialStockComputed[] {
  const materials = useInventoryStore((state) => state.materials);
  const movements = useInventoryStore((state) => state.movements);
  const replenishFactor = useInventoryStore((state) => state.settings.replenishFactor);

  const startMs = periodFilter?.startDate ? periodFilter.startDate.getTime() : null;
  const endMs = periodFilter?.endDate ? periodFilter.endDate.getTime() : null;

  const normalizedFilter = useMemo(() => {
    if (startMs === null && endMs === null) return undefined;
    return {
      startDate: startMs !== null ? new Date(startMs) : undefined,
      endDate: endMs !== null ? new Date(endMs) : undefined,
    };
  }, [startMs, endMs]);

  return useMemo(() => {
    const activeMaterials = materials.filter((m) => m.active);
    return computeAllMaterialsStock(activeMaterials, movements, replenishFactor, normalizedFilter);
  }, [materials, movements, replenishFactor, normalizedFilter]);
}
