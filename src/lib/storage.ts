import {
  initialMaterials,
  initialMovements,
  initialPurchases,
  initialSettings,
  initialAuditLogs,
} from '../data/initialData';
import { Material, Movement, PurchaseRequest, Settings, AuditEntry } from '../types';

export interface DiagnosticError {
  id: string;
  timestamp: string;
  message: string;
  source?: string;
  stack?: string;
}

const MAX_DIAGNOSTIC_ERRORS = 50;
const diagnosticErrorsBuffer: DiagnosticError[] = [];

/**
 * Registra erros globais e de runtime para a seção de Diagnóstico em Configurações
 */
export function recordDiagnosticError(error: unknown, source: string = 'Runtime'): void {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;
  const entry: DiagnosticError = {
    id: `err-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    message,
    source,
    stack,
  };

  diagnosticErrorsBuffer.unshift(entry);
  if (diagnosticErrorsBuffer.length > MAX_DIAGNOSTIC_ERRORS) {
    diagnosticErrorsBuffer.pop();
  }

  // Tenta persistir no sessionStorage se disponível
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem('almox-diagnostic-errors', JSON.stringify(diagnosticErrorsBuffer));
    }
  } catch {}
}

/**
 * Retorna os últimos 50 erros capturados para exibição no relatório de diagnóstico
 */
export function getDiagnosticErrors(): DiagnosticError[] {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const saved = window.sessionStorage.getItem('almox-diagnostic-errors');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch {}
  return [...diagnosticErrorsBuffer];
}

/**
 * Limpa o histórico de erros do diagnóstico
 */
export function clearDiagnosticErrors(): void {
  diagnosticErrorsBuffer.length = 0;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem('almox-diagnostic-errors');
    }
  } catch {}
}

/**
 * Gera identificadores únicos resilientes compatíveis com contextos seguros e inseguros (sem crypto.randomUUID)
 */
export function generateSafeId(prefix = 'id'): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}-${crypto.randomUUID()}`;
    }
  } catch {}
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Acessa com segurança o objeto localStorage do navegador sem lançar exceção em janelas anônimas
 */
export function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && 'localStorage' in window && window.localStorage) {
      const testKey = '__almox_access_probe__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Mantém no máximo 3 cópias de quarentena mais recentes, removendo as antigas para preservar a cota do storage
 */
export function pruneOldQuarantines(storage?: Storage | null): void {
  const store = storage || getSafeLocalStorage();
  if (!store) return;
  try {
    const quarantineKeys: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (k && k.includes('-quarantine-')) {
        quarantineKeys.push(k);
      }
    }
    // Ordenar decrescente pelo carimbo de data no final da chave
    quarantineKeys.sort((a, b) => b.localeCompare(a));
    // Manter no máximo 3 cópias
    for (let j = 3; j < quarantineKeys.length; j++) {
      const keyToRemove = quarantineKeys[j];
      if (keyToRemove) store.removeItem(keyToRemove);
    }
  } catch {}
}

/**
 * Lista os instantâneos de dados em quarentena disponíveis para restauração
 */
export function listQuarantineSnapshots(): { key: string; date: string; sizeBytes: number }[] {
  const snapshots: { key: string; date: string; sizeBytes: number }[] = [];
  const store = getSafeLocalStorage();
  if (!store) return [];
  try {
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (k && k.includes('-quarantine-')) {
        const val = store.getItem(k) || '';
        const match = k.match(/-quarantine-(\d+)/);
        const timestamp = match && match[1] ? Number(match[1]) : Date.now();
        snapshots.push({
          key: k,
          date: new Date(timestamp).toISOString(),
          sizeBytes: val.length * 2,
        });
      }
    }
    snapshots.sort((a, b) => b.key.localeCompare(a.key));
  } catch {}
  return snapshots;
}

/**
 * Restaura e sanitiza o banco de dados a partir de uma chave de quarentena salva
 */
export function restoreFromQuarantine(quarantineKey: string): boolean {
  const store = getSafeLocalStorage();
  if (!store) return false;
  try {
    const raw = store.getItem(quarantineKey);
    if (!raw) return false;

    let parsed: unknown = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return false;
    }

    if (parsed && typeof parsed === 'object') {
      const stateObj = 'state' in parsed ? (parsed as { state: unknown }).state : parsed;
      const sanitized = validateAndSanitizeStoredState(stateObj);
      const envelope = JSON.stringify({ state: sanitized, version: 1 });
      store.setItem('almox-inventory-storage', envelope);
      return true;
    }
  } catch (err) {
    recordDiagnosticError(err, 'restoreFromQuarantine');
  }
  return false;
}

/**
 * Retorna o JSON bruto persistido no storage para download de emergência pelo ErrorBoundary
 */
export function getRawEmergencyBackup(): string | null {
  const store = getSafeLocalStorage();
  if (store) {
    try {
      const raw = store.getItem('almox-inventory-storage');
      if (raw && raw.trim().length > 0) {
        return raw;
      }
    } catch {}
  }
  return null;
}

/**
 * Retorna estatísticas de uso em bytes, megabytes e percentual de quota do localStorage (5 MB padrão)
 */
export function getStorageUsage(): {
  bytes: number;
  kb: number;
  mb: number;
  itemCount: number;
  quotaPercent: number;
  isNearQuota: boolean;
} {
  let totalBytes = 0;
  let count = 0;
  const store = getSafeLocalStorage();

  if (store) {
    try {
      count = store.length;
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i);
        if (key) {
          const val = store.getItem(key) || '';
          totalBytes += (key.length + val.length) * 2; // UTF-16 aproximado
        }
      }
    } catch {}
  }

  const maxQuotaBytes = 5 * 1024 * 1024; // 5 MB típica cota de navegador
  const quotaPercent = Math.min(100, Math.round((totalBytes / maxQuotaBytes) * 100));

  return {
    bytes: totalBytes,
    kb: Math.round(totalBytes / 1024),
    mb: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    itemCount: count,
    quotaPercent,
    isNearQuota: quotaPercent >= 70,
  };
}

/**
 * Verifica se um storage é acessível e possui permissão de leitura/gravação
 */
export function isStorageAccessible(storage?: Storage): boolean {
  if (!storage) return false;
  try {
    const testKey = '__almox_storage_test__';
    storage.setItem(testKey, '1');
    storage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Cria um wrapper de armazenamento ultra-resiliente com:
 * 1. Fallback em memória caso o localStorage esteja bloqueado (navegação anônima/privada).
 * 2. Proteção contra QuotaExceededError (grava em memória e avisa sem travar a UI).
 * 3. Chave de quarentena caso o dado salvo esteja corrompido, evitando perda total.
 */
export function createResilientStorage(preferredStorage?: Storage) {
  const memoryMap = new Map<string, string>();
  let isNativeAvailable = isStorageAccessible(preferredStorage);

  return {
    getItem: (key: string): string | null => {
      // 1. Tenta memória primeiro se já houver gravação recente em fallback
      if (memoryMap.has(key)) {
        return memoryMap.get(key) ?? null;
      }

      if (isNativeAvailable && preferredStorage) {
        try {
          const raw = preferredStorage.getItem(key);
          if (raw === null) return null;

          // Validação rápida de integridade JSON
          try {
            JSON.parse(raw);
            return raw;
          } catch (jsonErr) {
            // Dado corrompido: faz quarentena antes de resetar!
            const quarantineKey = `${key}-quarantine-${Date.now()}`;
            try {
              preferredStorage.setItem(quarantineKey, raw);
              pruneOldQuarantines(preferredStorage);
            } catch {}

            recordDiagnosticError(
              `Dado corrompido no storage para chave "${key}". Salvo em quarentena: ${quarantineKey}`,
              'Storage.getItem'
            );

            // Retorna fallback limpo estruturado
            const safeFallback = JSON.stringify({
              state: {
                materials: initialMaterials,
                movements: initialMovements,
                purchases: initialPurchases,
                settings: initialSettings,
                auditLogs: initialAuditLogs,
              },
              version: 1,
            });
            memoryMap.set(key, safeFallback);
            return safeFallback;
          }
        } catch (readErr) {
          recordDiagnosticError(readErr, 'Storage.getItemNative');
          return memoryMap.get(key) ?? null;
        }
      }

      return memoryMap.get(key) ?? null;
    },

    setItem: (key: string, value: string): void => {
      // Sempre mantém cópia no mapa em memória
      memoryMap.set(key, value);

      if (isNativeAvailable && preferredStorage) {
        try {
          preferredStorage.setItem(key, value);
        } catch (writeErr: unknown) {
          const isQuota =
            writeErr instanceof Error &&
            (writeErr.name === 'QuotaExceededError' ||
              writeErr.name === 'NS_ERROR_DOM_QUOTA_REACHED');

          recordDiagnosticError(
            isQuota
              ? `Cota máxima de armazenamento atingida (${key}). Dados mantidos em memória.`
              : `Falha de gravação no storage (${key}): ${writeErr}`,
            'Storage.setItem'
          );

          if (isQuota && typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('almox-storage-quota-exceeded', {
                detail: { key, message: 'Cota de armazenamento atingida.' },
              })
            );
          }
        }
      }
    },

    removeItem: (key: string): void => {
      memoryMap.delete(key);
      if (isNativeAvailable && preferredStorage) {
        try {
          preferredStorage.removeItem(key);
        } catch (err) {
          recordDiagnosticError(err, 'Storage.removeItem');
        }
      }
    },
  };
}

/**
 * Valida e sanitiza objetos de estado para garantir tipos e valores seguros
 */
export function validateAndSanitizeStoredState(raw: unknown): {
  materials: Material[];
  movements: Movement[];
  purchases: PurchaseRequest[];
  settings: Settings;
  auditLogs: AuditEntry[];
} {
  const fallback = {
    materials: initialMaterials,
    movements: initialMovements,
    purchases: initialPurchases,
    settings: initialSettings,
    auditLogs: initialAuditLogs,
  };

  if (!raw || typeof raw !== 'object') return fallback;

  const obj = raw as Record<string, unknown>;

  // Materiais
  let materials: Material[] = fallback.materials;
  if (Array.isArray(obj.materials)) {
    materials = obj.materials.map((m: unknown, idx: number) => {
      if (!m || typeof m !== 'object') {
        return {
          id: `mat-fallback-${idx}`,
          code: `COD-${idx}`,
          name: 'Material Recuperado',
          category: 'Geral',
          unit: 'un',
          initialStock: 0,
          minStock: 0,
          unitCost: 0,
          location: '',
          defaultSupplier: '',
          active: true,
        };
      }
      const item = m as Record<string, unknown>;
      const initStock = Number(item.initialStock);
      const minStk = Number(item.minStock);
      const cost = Number(item.unitCost);

      return {
        id: String(item.id || `mat-${idx}`),
        code: String(item.code || `COD-${idx}`).trim(),
        name: String(item.name || 'Sem nome').trim(),
        category: String(item.category || 'Geral').trim(),
        unit: (item.unit as Material['unit']) || 'un',
        initialStock: isNaN(initStock) ? 0 : initStock,
        minStock: isNaN(minStk) ? 0 : Math.max(0, minStk),
        unitCost: isNaN(cost) ? 0 : Math.max(0, cost),
        location: String(item.location || '').trim(),
        defaultSupplier: String(item.defaultSupplier || '').trim(),
        active: item.active !== false,
      };
    });
  }

  // Movimentações
  let movements: Movement[] = fallback.movements;
  if (Array.isArray(obj.movements)) {
    movements = obj.movements.map((mov: unknown, idx: number) => {
      if (!mov || typeof mov !== 'object') {
        return {
          id: `mov-fallback-${idx}`,
          materialId: '',
          date: new Date().toISOString(),
          type: 'IN',
          quantity: 0,
          document: 'S/DOC',
          counterparty: 'Sistema',
          responsible: 'Sistema',
          isAdjustment: false,
        };
      }
      const item = mov as Record<string, unknown>;
      const qty = Number(item.quantity);

      return {
        id: String(item.id || `mov-${idx}`),
        materialId: String(item.materialId || ''),
        date: String(item.date || new Date().toISOString()),
        type: item.type === 'OUT' ? 'OUT' : 'IN',
        quantity: isNaN(qty) ? 0 : Math.max(0, qty),
        document: String(item.document || 'S/DOC').trim(),
        counterparty: String(item.counterparty || '').trim(),
        responsible: String(item.responsible || 'Almoxarife').trim(),
        notes: item.notes ? String(item.notes).trim() : undefined,
        isAdjustment: Boolean(item.isAdjustment),
      };
    });
  }

  // Solicitações de Compra
  let purchases: PurchaseRequest[] = fallback.purchases;
  if (Array.isArray(obj.purchases)) {
    purchases = obj.purchases as PurchaseRequest[];
  }

  // Configurações
  let settings: Settings = fallback.settings;
  if (obj.settings && typeof obj.settings === 'object') {
    const s = obj.settings as Record<string, unknown>;
    settings = {
      ...fallback.settings,
      ...s,
      replenishFactor: Math.max(1, Number(s.replenishFactor) || 2),
      allowNegativeStock: Boolean(s.allowNegativeStock),
      categories: Array.isArray(s.categories) ? (s.categories as string[]) : fallback.settings.categories,
      suppliers: Array.isArray(s.suppliers) ? (s.suppliers as string[]) : fallback.settings.suppliers,
    };
  }

  // Auditoria
  let auditLogs: AuditEntry[] = fallback.auditLogs;
  if (Array.isArray(obj.auditLogs)) {
    auditLogs = obj.auditLogs as AuditEntry[];
  }

  return {
    materials,
    movements,
    purchases,
    settings,
    auditLogs,
  };
}
