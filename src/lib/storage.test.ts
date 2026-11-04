import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  createResilientStorage,
  validateAndSanitizeStoredState,
  getStorageUsage,
} from './storage';

describe('BUG-S0-02 & BUG-S0-03: Armazenamento Resiliente, Quarentena e Validação Schema', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    vi.restoreAllMocks();
  });

  it('salva em memória e não crasha quando localStorage.setItem lança QuotaExceededError', () => {
    const memoryFallback = new Map<string, string>();
    const mockStorage = {
      getItem: vi.fn((key: string) => memoryFallback.get(key) ?? null),
      setItem: vi.fn(() => {
        const err = new Error('Quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }),
      removeItem: vi.fn((key: string) => memoryFallback.delete(key)),
    };

    const resilient = createResilientStorage(mockStorage as unknown as Storage);

    // setItem não deve lançar exceção
    expect(() => {
      resilient.setItem('test-key', JSON.stringify({ hello: 'world' }));
    }).not.toThrow();

    // Deve ser recuperável pelo getItem através do fallback
    const retrieved = resilient.getItem('test-key');
    expect(retrieved).toContain('hello');
  });

  it('guarda dado corrompido em chave de quarentena quando JSON for inválido', () => {
    const fakeStore = new Map<string, string>();
    fakeStore.set('estoque-lite-storage', '{"materials": [corrupted JSON');

    const mockStorage = {
      getItem: (key: string) => fakeStore.get(key) ?? null,
      setItem: (key: string, val: string) => fakeStore.set(key, val),
      removeItem: (key: string) => fakeStore.delete(key),
    };

    const resilient = createResilientStorage(mockStorage as unknown as Storage);
    const item = resilient.getItem('estoque-lite-storage');

    // Não deve lançar erro
    expect(item).not.toBeNull();

    // Chave de quarentena deve ter sido criada no storage
    let quarantineFound = false;
    for (const key of fakeStore.keys()) {
      if (key.startsWith('estoque-lite-storage-quarantine-')) {
        quarantineFound = true;
        expect(fakeStore.get(key)).toBe('{"materials": [corrupted JSON');
      }
    }
    expect(quarantineFound).toBe(true);
  });

  it('valida e sanitiza estado com campos corrompidos ou tipos errados sem crashar', () => {
    const corruptedState = {
      materials: [
        {
          id: 'mat-1',
          code: 'MAT-1',
          name: 'Item 1',
          category: 'Geral',
          unit: 'un',
          initialStock: 'invalid' as unknown as number, // string ao invés de number
          minStock: NaN,
          unitCost: undefined,
          active: true,
        },
      ],
      movements: [
        {
          id: 'mov-1',
          materialId: 'mat-1',
          type: 'IN',
          quantity: NaN, // NaN
          date: '2026-11-04',
          document: 'NF-1',
          counterparty: 'Fornecedor',
          responsible: 'Operador',
        },
      ],
    };

    const sanitized = validateAndSanitizeStoredState(corruptedState);

    expect(sanitized.materials[0].initialStock).toBe(0);
    expect(sanitized.materials[0].minStock).toBe(0);
    expect(sanitized.movements[0].quantity).toBe(0);
    expect(Array.isArray(sanitized.purchases)).toBe(true);
    expect(sanitized.settings).toBeDefined();
  });

  it('calcula métricas de uso do storage em bytes e KB sem falhar', () => {
    const usage = getStorageUsage();
    expect(typeof usage.bytes).toBe('number');
    expect(typeof usage.kb).toBe('number');
    expect(typeof usage.mb).toBe('number');
    expect(usage.bytes).toBeGreaterThanOrEqual(0);
  });
});
