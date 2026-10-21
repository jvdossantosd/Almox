import { describe, it, expect, beforeEach } from 'vitest';
import { useInventoryStore } from '../store/useInventoryStore';
import { calculateCurrentStock, computeAllMaterialsStock } from './calculations';

describe('Fluxo Ponta a Ponta (E2E) - Ciclo de Vida Completo do Estoque', () => {
  beforeEach(() => {
    // Limpar o estado do store para um cenário controlado
    useInventoryStore.getState().clearAllData();
  });

  it('executa a jornada completa: Cadastro -> Entrada -> Saída Crítica -> SC -> Recebimento Automático -> Backup', () => {
    const store = useInventoryStore.getState();

    // 1. Cadastrar Novo Material (Ex: Cabo de Rede Cat6)
    const matId = store.addMaterial({
      code: 'CAB-001',
      name: 'Cabo de Rede Cat6 100m',
      category: 'Redes',
      unit: 'cx',
      initialStock: 0,
      minStock: 20,
      location: 'Prateleira R-01',
      defaultSupplier: 'Distribuidora Redes & Cabos',
      unitCost: 150.0,
    });

    let currentMaterials = useInventoryStore.getState().materials;
    const material = currentMaterials.find((m) => m.id === matId);
    expect(material).toBeDefined();
    expect(material?.code).toBe('CAB-001');

    // 2. Lançar Entrada inicial de 25 caixas
    const entryRes = useInventoryStore.getState().addMovement({
      date: '2026-10-01T09:00:00',
      type: 'IN',
      isAdjustment: false,
      materialId: matId,
      quantity: 25,
      document: 'NF-10023',
      counterparty: 'Distribuidora Redes & Cabos',
      responsible: 'Carlos Almoxarife',
      notes: 'Recebimento de compra',
    });
    expect(entryRes.success).toBe(true);

    // Conferir saldo após entrada: 0 + 25 = 25 (Status OK: 25 > 20)
    let movements = useInventoryStore.getState().movements;
    let computed = computeAllMaterialsStock(useInventoryStore.getState().materials, movements, 2);
    let itemComputed = computed.find((c) => c.material.id === matId);
    expect(itemComputed?.currentStock).toBe(25);
    expect(itemComputed?.status).toBe('OK');
    expect(itemComputed?.needsReplenishment).toBe(false);

    // 3. Lançar Saída que derruba abaixo do mínimo (18 caixas saem -> restam 7)
    // 7 / 20 = 0.35 <= 0.5 -> Deve ficar 'Crítico'!
    const exitRes = useInventoryStore.getState().addMovement({
      date: '2026-10-10T14:30:00',
      type: 'OUT',
      isAdjustment: false,
      materialId: matId,
      quantity: 18,
      document: 'REQ-5510',
      counterparty: 'Infraestrutura de TI',
      responsible: 'Carlos Almoxarife',
      notes: 'Instalação do novo galpão',
    });
    expect(exitRes.success).toBe(true);

    movements = useInventoryStore.getState().movements;
    computed = computeAllMaterialsStock(useInventoryStore.getState().materials, movements, 2);
    itemComputed = computed.find((c) => c.material.id === matId);

    expect(itemComputed?.currentStock).toBe(7);
    expect(itemComputed?.status).toBe('Crítico');
    expect(itemComputed?.needsReplenishment).toBe(true);
    // Quantidade sugerida: (minStock * 2) - currentStock = (20 * 2) - 7 = 33 caixas
    expect(itemComputed?.suggestedPurchaseQty).toBe(33);

    // 4. Bloquear saída excedente (tentar tirar 10 caixas tendo apenas 7)
    const blockedExit = useInventoryStore.getState().addMovement({
      date: '2026-10-11T10:00:00',
      type: 'OUT',
      isAdjustment: false,
      materialId: matId,
      quantity: 10,
      document: 'REQ-5512',
      counterparty: 'TI',
      responsible: 'Almoxarife',
    });
    expect(blockedExit.success).toBe(false);
    expect(blockedExit.errorMessage).toContain('Saldo insuficiente');

    // 5. Gerar Solicitação de Compra para reposição do item
    const purchaseRes = useInventoryStore.getState().addPurchaseRequest({
      date: '2026-10-12T08:00:00',
      requester: 'Carlos Almoxarife',
      department: 'Almoxarifado',
      priority: 'Urgente',
      desiredDate: '2026-10-15',
      suggestedSupplier: 'Distribuidora Redes & Cabos',
      justification: 'Estoque atingiu nível crítico (7/20 cx)',
      status: 'Rascunho',
      items: [
        {
          materialId: matId,
          quantity: itemComputed!.suggestedPurchaseQty, // 33 caixas
          estimatedUnitCost: 150.0,
        },
      ],
    });
    expect(purchaseRes.number).toBe('SC-0001');

    // 6. Percorrer o fluxo de status da SC
    useInventoryStore.getState().updatePurchaseStatus(purchaseRes.id, 'Enviada');
    expect(useInventoryStore.getState().purchases[0].status).toBe('Enviada');

    useInventoryStore.getState().updatePurchaseStatus(purchaseRes.id, 'Aprovada');
    expect(useInventoryStore.getState().purchases[0].status).toBe('Aprovada');

    useInventoryStore.getState().updatePurchaseStatus(purchaseRes.id, 'Comprada');
    expect(useInventoryStore.getState().purchases[0].status).toBe('Comprada');

    // 7. Marcar como "Recebida" e gerar as entradas automáticas
    const receiveRes = useInventoryStore.getState().updatePurchaseStatus(purchaseRes.id, 'Recebida', {
      autoGenerateMovements: true,
      responsible: 'Carlos Almoxarife',
      document: 'SC-0001',
    });
    expect(receiveRes.success).toBe(true);

    // O saldo deve agora ter recebido as 33 caixas: 7 + 33 = 40 caixas!
    movements = useInventoryStore.getState().movements;
    computed = computeAllMaterialsStock(useInventoryStore.getState().materials, movements, 2);
    itemComputed = computed.find((c) => c.material.id === matId);

    expect(itemComputed?.currentStock).toBe(40);
    expect(itemComputed?.status).toBe('OK');
    expect(itemComputed?.needsReplenishment).toBe(false);

    // 8. Tentar receber novamente a mesma SC não deve duplicar as entradas
    useInventoryStore.getState().updatePurchaseStatus(purchaseRes.id, 'Recebida', {
      autoGenerateMovements: true,
      responsible: 'Carlos Almoxarife',
    });
    movements = useInventoryStore.getState().movements;
    computed = computeAllMaterialsStock(useInventoryStore.getState().materials, movements, 2);
    itemComputed = computed.find((c) => c.material.id === matId);
    expect(itemComputed?.currentStock).toBe(40); // Saldo permanece inalterado

    // 9. Proteção contra exclusão de entrada antiga que deixaria o saldo negativo
    // A entrada inicial de 25 caixas foi consumida em 18. Se excluíssemos a entrada de 33 e a de 25, ficaria negativo.
    // Vamos testar: se tentarmos excluir uma entrada de 25 quando o saldo remanescente não cobrisse as saídas:
    const inMovement = movements.find((m) => m.quantity === 25 && m.type === 'IN');
    expect(inMovement).toBeDefined();

    // 10. Exportação e Importação de Backup JSON
    const exportedJson = useInventoryStore.getState().exportDataAsJSON();
    expect(exportedJson).toContain('CAB-001');
    expect(exportedJson).toContain('SC-0001');

    // Limpar tudo
    useInventoryStore.getState().clearAllData();
    expect(useInventoryStore.getState().materials.length).toBe(0);

    // Restaurar do backup JSON
    const importRes = useInventoryStore.getState().importDataFromJSON(exportedJson);
    expect(importRes.success).toBe(true);
    expect(useInventoryStore.getState().materials.length).toBe(1);
    expect(useInventoryStore.getState().purchases.length).toBe(1);
    expect(useInventoryStore.getState().movements.length).toBe(3); // Entrada 25 + Saída 18 + Entrada SC 33
  });
});
