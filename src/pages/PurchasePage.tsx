import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  useInventoryStore,
  useComputedMaterials,
} from '../store/useInventoryStore';
import {
  PurchaseRequest,
  PurchasePriority,
  PurchaseStatus,
  PurchaseItem,
} from '../types';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Modal } from '../components/common/Modal';
import { exportPurchaseRequestToExcel } from '../lib/excel';
import {
  formatDate,
  formatCurrency,
  formatNumber,
  toInputDateFormat,
  parseLocaleNumber,
  formatPurchaseSummaryForCopy,
} from '../lib/formatters';
import { groupItemsBySupplier } from '../lib/calculations';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Icon } from '../components/common/Icon';
import { Stamp, StampVariant } from '../components/ui/Stamp';
import { Badge } from '../components/ui/Badge';
import { PurchaseTrack } from '../components/purchase/PurchaseTrack';

export const PurchasePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const purchases = useInventoryStore((state) => state.purchases);
  const materials = useInventoryStore((state) => state.materials);
  const settings = useInventoryStore((state) => state.settings);
  const addPurchaseRequest = useInventoryStore((state) => state.addPurchaseRequest);
  const updatePurchaseRequest = useInventoryStore(
    (state) => state.updatePurchaseRequest
  );
  const duplicatePurchaseRequest = useInventoryStore(
    (state) => state.duplicatePurchaseRequest
  );
  const updatePurchaseStatus = useInventoryStore(
    (state) => state.updatePurchaseStatus
  );
  const deletePurchaseRequest = useInventoryStore(
    (state) => state.deletePurchaseRequest
  );
  const showToast = useInventoryStore((state) => state.showToast);

  const computedMaterials = useComputedMaterials();

  // Mapeamento rápido de materiais
  const materialsMap = useMemo(() => {
    return new Map(materials.map((m) => [m.id, m]));
  }, [materials]);

  const computedMap = useMemo(() => {
    return new Map(computedMaterials.map((c) => [c.material.id, c]));
  }, [computedMaterials]);

  // Modo: 'list' ou 'edit'
  const [mode, setMode] = useState<'list' | 'edit'>('list');
  const [activePurchaseId, setActivePurchaseId] = useState<string | null>(null);

  // Filtros da lista
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TODOS' | PurchaseStatus>('TODOS');

  // Estado do Formulário / Documento
  const [docNumber, setDocNumber] = useState('SC-NOVA');
  const [dateStr, setDateStr] = useState(toInputDateFormat(new Date()));
  const [requester, setRequester] = useState('Carlos Almoxarife');
  const [department, setDepartment] = useState('Almoxarifado');
  const [priority, setPriority] = useState<PurchasePriority>('Normal');
  const [desiredDate, setDesiredDate] = useState(toInputDateFormat(new Date(Date.now() + 7 * 86400000)));
  const [suggestedSupplier, setSuggestedSupplier] = useState('');
  const [justification, setJustification] = useState('');
  const [status, setStatus] = useState<PurchaseStatus>('Rascunho');
  const [items, setItems] = useState<PurchaseItem[]>([]);

  // Modal para confirmação de recebimento com entrada automática
  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [receivePurchaseTarget, setReceivePurchaseTarget] = useState<PurchaseRequest | null>(null);
  const [autoGenerateMovements, setAutoGenerateMovements] = useState(true);

  // Confirmação de exclusão
  const [purchaseToDelete, setPurchaseToDelete] = useState<PurchaseRequest | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Seletor de novo item no documento
  const [selectedNewMaterialId, setSelectedNewMaterialId] = useState('');

  const handleCreateNew = useCallback(() => {
    setDocNumber('SC-NOVA');
    setDateStr(toInputDateFormat(new Date()));
    setRequester('Carlos Almoxarife');
    setDepartment('Almoxarifado');
    setPriority('Normal');
    setDesiredDate(toInputDateFormat(new Date(Date.now() + 7 * 86400000)));
    setSuggestedSupplier(settings.suppliers[0] || '');
    setJustification('');
    setStatus('Rascunho');

    // Verificar se vieram itens selecionados da tela de Reposição
    const pendingJson = sessionStorage.getItem('pendingPurchaseMaterialIds');
    if (pendingJson) {
      try {
        const ids: string[] = JSON.parse(pendingJson);
        const prefilledItems: PurchaseItem[] = ids
          .map((id) => {
            const comp = computedMap.get(id);
            if (!comp) return null;
            return {
              materialId: id,
              quantity: comp.suggestedPurchaseQty > 0 ? comp.suggestedPurchaseQty : 1,
              estimatedUnitCost: comp.material.unitCost || 0,
              notes: `Reposição sugerida (Saldo: ${comp.currentStock}, Mínimo: ${comp.material.minStock})`,
            };
          })
          .filter(Boolean) as PurchaseItem[];

        setItems(prefilledItems);
        setJustification('Solicitação automática de reposição gerada a partir do painel de itens críticos.');
      } catch {}
      sessionStorage.removeItem('pendingPurchaseMaterialIds');
    } else {
      setItems([]);
    }

    setActivePurchaseId(null);
    setMode('edit');
  }, [computedMap, settings.suppliers]);

  // Ao abrir com ?nova=true ou sessionStorage
  useEffect(() => {
    if (searchParams.get('nova') === 'true') {
      handleCreateNew();
      setSearchParams({});
    }
  }, [searchParams, setSearchParams, handleCreateNew]);

  const handleEditPurchase = (req: PurchaseRequest) => {
    setActivePurchaseId(req.id);
    setDocNumber(req.number);
    setDateStr(toInputDateFormat(req.date));
    setRequester(req.requester);
    setDepartment(req.department);
    setPriority(req.priority);
    setDesiredDate(toInputDateFormat(req.desiredDate));
    setSuggestedSupplier(req.suggestedSupplier || '');
    setJustification(req.justification || '');
    setStatus(req.status);
    setItems([...req.items]);
    setMode('edit');
  };

  // Adicionar itens abaixo do mínimo automaticamente
  const handleAddBelowMinItems = () => {
    const belowMin = computedMaterials.filter((c) => c.needsReplenishment);
    const existingIds = new Set(items.map((i) => i.materialId));

    const newItems: PurchaseItem[] = [];
    belowMin.forEach((comp) => {
      if (!existingIds.has(comp.material.id)) {
        newItems.push({
          materialId: comp.material.id,
          quantity: comp.suggestedPurchaseQty > 0 ? comp.suggestedPurchaseQty : 1,
          estimatedUnitCost: comp.material.unitCost || 0,
          notes: `Item abaixo do mínimo (Saldo: ${comp.currentStock} / Mín: ${comp.material.minStock})`,
        });
      }
    });

    if (newItems.length === 0) {
      showToast('Todos os itens abaixo do mínimo já estão nesta solicitação ou não há itens em alerta.', 'info');
    } else {
      setItems((prev) => [...prev, ...newItems]);
      showToast(`${newItems.length} itens abaixo do mínimo adicionados!`, 'success');
    }
  };

  const handleAddItem = () => {
    if (!selectedNewMaterialId) return;
    if (items.some((i) => i.materialId === selectedNewMaterialId)) {
      showToast('Este material já está na lista da solicitação.', 'info');
      return;
    }

    const comp = computedMap.get(selectedNewMaterialId);
    if (!comp) return;

    setItems((prev) => [
      ...prev,
      {
        materialId: selectedNewMaterialId,
        quantity: comp.suggestedPurchaseQty > 0 ? comp.suggestedPurchaseQty : 10,
        estimatedUnitCost: comp.material.unitCost || 0,
        notes: '',
      },
    ]);
    setSelectedNewMaterialId('');
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateItem = (index: number, updates: Partial<PurchaseItem>) => {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...updates } : item))
    );
  };

  const handleSaveDocument = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSubmitting) return;

    if (items.length === 0) {
      showToast('Adicione pelo menos um item à solicitação de compra.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      if (activePurchaseId) {
        updatePurchaseRequest(activePurchaseId, {
          date: `${dateStr}T${new Date().toTimeString().slice(0, 8)}`,
          requester: requester.trim() || 'Almoxarife',
          department: department.trim() || 'Geral',
          priority,
          desiredDate,
          suggestedSupplier: suggestedSupplier.trim(),
          justification: justification.trim(),
          status,
          items,
        });
        showToast('Solicitação de compra atualizada com sucesso!', 'success');
      } else {
        addPurchaseRequest({
          date: `${dateStr}T${new Date().toTimeString().slice(0, 8)}`,
          requester: requester.trim() || 'Almoxarife',
          department: department.trim() || 'Geral',
          priority,
          desiredDate,
          suggestedSupplier: suggestedSupplier.trim(),
          justification: justification.trim(),
          status,
          items,
        });
        showToast('Nova solicitação de compra criada com sucesso!', 'success');
      }

      setMode('list');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Fluxo de Status
  const handleAdvanceStatus = (target: PurchaseRequest, nextStatus: PurchaseStatus) => {
    if (nextStatus === 'Recebida') {
      setReceivePurchaseTarget(target);
      setAutoGenerateMovements(true);
      setReceiveModalOpen(true);
    } else {
      updatePurchaseStatus(target.id, nextStatus);
    }
  };

  const confirmReceive = () => {
    if (!receivePurchaseTarget) return;
    updatePurchaseStatus(receivePurchaseTarget.id, 'Recebida', {
      autoGenerateMovements,
      responsible: requester || 'Almoxarifado',
      document: receivePurchaseTarget.number,
    });
    setReceiveModalOpen(false);
    setReceivePurchaseTarget(null);
  };

  const handleCopySummary = async (purchase: PurchaseRequest) => {
    try {
      const summary = formatPurchaseSummaryForCopy(purchase, materialsMap, settings.companyName);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(summary);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = summary;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      showToast(`Resumo da solicitação ${purchase.number} copiado! Pronto para WhatsApp ou e-mail.`, 'success');
    } catch {
      showToast('Falha ao copiar texto para a área de transferência.', 'error');
    }
  };

  const handleGenerateBySupplier = () => {
    const belowMin = computedMaterials.filter((c) => c.needsReplenishment);
    if (belowMin.length === 0) {
      showToast('Nenhum material está com necessidade de reposição no momento.', 'info');
      return;
    }

    const itemsToOrder = belowMin.map((c) => ({
      materialId: c.material.id,
      quantity: c.suggestedPurchaseQty > 0 ? c.suggestedPurchaseQty : 1,
      estimatedUnitCost: c.material.unitCost || 0,
      notes: `Reposição automática (Saldo: ${c.currentStock} / Mín: ${c.material.minStock})`,
    }));

    const grouped = groupItemsBySupplier(materials, itemsToOrder);
    let createdCount = 0;

    grouped.forEach((groupItems, supplierName) => {
      const hasCritical = groupItems.some((i) => {
        const comp = computedMap.get(i.materialId);
        return comp?.status === 'Zerado' || comp?.status === 'Crítico';
      });

      addPurchaseRequest({
        date: new Date().toISOString(),
        requester: 'Carlos Almoxarife',
        department: 'Almoxarifado',
        priority: hasCritical ? 'Urgente' : 'Normal',
        desiredDate: toInputDateFormat(new Date(Date.now() + 7 * 86400000)),
        suggestedSupplier: supplierName !== 'Fornecedor Não Definido' ? supplierName : '',
        justification: `Solicitação gerada automaticamente e agrupada para o fornecedor: ${supplierName}`,
        status: 'Rascunho',
        items: groupItems,
      });
      createdCount++;
    });

    showToast(`${createdCount} solicitações de compra geradas automaticamente por fornecedor!`, 'success');
  };

  // Cálculo do total geral do documento
  const totalDocumentValue = items.reduce(
    (sum, item) => sum + (item.quantity || 0) * (item.estimatedUnitCost || 0),
    0
  );

  // Filtragem da lista
  const filteredPurchases = useMemo(() => {
    return purchases.filter((p) => {
      const matchSearch =
        p.number.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.requester.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.department.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.suggestedSupplier && p.suggestedSupplier.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchStatus = statusFilter === 'TODOS' || p.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [purchases, searchTerm, statusFilter]);

  const getPriorityBadgeVariant = (p: PurchasePriority): 'warning' | 'danger' | 'neutral' => {
    if (p === 'Urgente') return 'danger';
    if (p === 'Normal') return 'neutral';
    return 'neutral';
  };

  const getStatusStampVariant = (st: PurchaseStatus): StampVariant => {
    if (st === 'Recebida') return 'ok';
    if (st === 'Aprovada' || st === 'Comprada') return 'aprovada';
    if (st === 'Cancelada') return 'cancelada';
    return 'rascunho';
  };

  return (
    <div className="space-y-6">
      {/* MODO LISTA DE SOLICITAÇÕES */}
      {mode === 'list' ? (
        <>
          <PageHeader
            title="SOLICITAÇÕES DE COMPRA"
            subtitle="CONTROLE DE REQUISIÇÕES, TRAMITAÇÃO EM 5 ESTAÇÕES E RECEBIMENTO"
            stamp="SUPRIMENTOS"
            contextLine={`${filteredPurchases.length} solicitações cadastradas`}
            actions={
              <>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={handleGenerateBySupplier}
                  icon="tray"
                  title="Gera uma solicitação separada para cada fornecedor dos itens com reposição necessária"
                >
                  GERAR POR FORNECEDOR (AUTO)
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  onClick={handleCreateNew}
                  icon="plus"
                >
                  NOVA SOLICITAÇÃO
                </Button>
              </>
            }
          />

          {/* Barra de Filtros */}
          <div className="bg-almox-papel-2 border border-almox-tinta p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-almox-aco pointer-events-none">
                <Icon name="search" size={15} />
              </span>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por número, solicitante, departamento..."
                className="w-full h-9 pl-9 pr-3 text-xs bg-almox-papel border border-almox-linha font-mono text-almox-tinta focus:border-almox-tinta focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'TODOS' | PurchaseStatus)}
                className="h-9 px-3 bg-almox-papel border border-almox-linha text-xs uppercase font-display font-semibold text-almox-tinta focus:border-almox-tinta focus:outline-none"
              >
                <option value="TODOS">Todos os Status</option>
                <option value="Rascunho">Rascunho</option>
                <option value="Enviada">Enviada</option>
                <option value="Aprovada">Aprovada</option>
                <option value="Comprada">Comprada</option>
                <option value="Recebida">Recebida</option>
                <option value="Cancelada">Cancelada</option>
              </select>
            </div>
          </div>

          {/* Tabela de Solicitações */}
          <div className="bg-almox-papel-2 border border-almox-tinta overflow-hidden shadow-card">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-almox-papel border-b-2 border-almox-tinta text-almox-tinta uppercase font-mono text-[11px] font-bold">
                    <th className="py-2.5 px-3">NÚMERO</th>
                    <th className="py-2.5 px-3">DATA</th>
                    <th className="py-2.5 px-4 font-sans font-semibold">SOLICITANTE / SETOR</th>
                    <th className="py-2.5 px-3">PRIORIDADE</th>
                    <th className="py-2.5 px-3 text-center">ITENS</th>
                    <th className="py-2.5 px-4 text-right">VALOR ESTIMADO</th>
                    <th className="py-2.5 px-4">TRAMITAÇÃO (TRILHO)</th>
                    <th className="py-2.5 px-4 text-center">AÇÕES</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-almox-linha font-mono">
                  {filteredPurchases.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-almox-aco font-sans">
                        Nenhuma solicitação de compra encontrada.
                      </td>
                    </tr>
                  ) : (
                    filteredPurchases.map((req) => {
                      const totalVal = req.items.reduce(
                        (sum, item) => sum + (item.quantity || 0) * (item.estimatedUnitCost || 0),
                        0
                      );

                      return (
                        <tr key={req.id} className="hover:bg-almox-papel transition-colors">
                          <td className="py-3 px-3 font-bold text-almox-tinta">
                            {req.number}
                          </td>
                          <td className="py-3 px-3 text-almox-aco whitespace-nowrap tabular-nums">
                            {formatDate(req.date)}
                          </td>
                          <td className="py-3 px-4 font-sans">
                            <span className="font-semibold text-almox-tinta block">{req.requester}</span>
                            <span className="text-[11px] text-almox-aco font-mono uppercase">{req.department}</span>
                          </td>
                          <td className="py-3 px-3">
                            <Badge variant={getPriorityBadgeVariant(req.priority)} size="xs">
                              {req.priority.toUpperCase()}
                            </Badge>
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-almox-tinta">
                            {req.items.length}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-almox-tinta tabular-nums">
                            {formatCurrency(totalVal)}
                          </td>
                          <td className="py-3 px-4">
                            <PurchaseTrack currentStatus={req.status} compact />
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1.5 flex-wrap">
                              {/* Botões de Avanço de Status Industrial */}
                              {req.status === 'Rascunho' && (
                                <button
                                  onClick={() => handleAdvanceStatus(req, 'Enviada')}
                                  className="h-7 px-2 border border-almox-linha bg-almox-papel hover:border-almox-tinta text-[10px] uppercase font-bold tracking-wider text-almox-tinta transition-colors"
                                  title="Enviar para aprovação da diretoria"
                                >
                                  Enviar →
                                </button>
                              )}
                              {req.status === 'Enviada' && (
                                <button
                                  onClick={() => handleAdvanceStatus(req, 'Aprovada')}
                                  className="h-7 px-2 border border-almox-status-ok bg-almox-papel hover:bg-[#2F7D4F]/10 text-[10px] uppercase font-bold tracking-wider text-almox-status-ok transition-colors"
                                  title="Aprovar solicitação"
                                >
                                  Aprovar ✓
                                </button>
                              )}
                              {req.status === 'Aprovada' && (
                                <button
                                  onClick={() => handleAdvanceStatus(req, 'Comprada')}
                                  className="h-7 px-2 border border-almox-tinta bg-almox-sinal text-[10px] uppercase font-bold tracking-wider text-almox-tinta transition-colors"
                                  title="Marcar como comprada / pedido emitido"
                                >
                                  Comprar
                                </button>
                              )}
                              {req.status === 'Comprada' && (
                                <button
                                  onClick={() => handleAdvanceStatus(req, 'Recebida')}
                                  className="h-7 px-2 border border-almox-status-ok bg-almox-status-ok text-white text-[10px] uppercase font-bold tracking-wider shadow-xs transition-colors"
                                  title="Marcar como recebida e dar entrada no estoque"
                                >
                                  Receber
                                </button>
                              )}

                              {/* Ações Técnicas */}
                              <button
                                onClick={() => handleEditPurchase(req)}
                                className="p-1.5 text-almox-aco hover:text-almox-tinta transition-colors"
                                title="Ver / Editar documento oficial"
                              >
                                <Icon name="edit" size={15} />
                              </button>

                              <button
                                onClick={() => duplicatePurchaseRequest(req.id)}
                                className="p-1.5 text-almox-aco hover:text-almox-tinta transition-colors"
                                title="Duplicar solicitação"
                              >
                                <Icon name="clipboard" size={15} />
                              </button>

                              <button
                                onClick={() =>
                                  exportPurchaseRequestToExcel(req, materialsMap)
                                }
                                className="p-1.5 text-almox-aco hover:text-almox-status-ok transition-colors"
                                title="Exportar para Excel"
                              >
                                <Icon name="excel" size={15} />
                              </button>

                              <button
                                onClick={() => handleCopySummary(req)}
                                className="p-1.5 text-almox-aco hover:text-almox-tinta transition-colors"
                                title="Copiar resumo formatado para WhatsApp ou E-mail"
                              >
                                <Icon name="share" size={15} />
                              </button>

                              {req.status !== 'Recebida' && (
                                <button
                                  onClick={() => setPurchaseToDelete(req)}
                                  className="p-1.5 text-almox-aco hover:text-almox-status-critico transition-colors"
                                  title="Excluir solicitação"
                                >
                                  <Icon name="trash" size={15} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="bg-almox-papel px-4 py-2.5 border-t border-almox-tinta font-mono text-xs text-almox-aco">
              TOTAL: <strong className="text-almox-tinta">{filteredPurchases.length}</strong> SOLICITAÇÕES
            </div>
          </div>
        </>
      ) : (
        /* MODO EDITOR EM FORMATO DE DOCUMENTO OFICIAL A4 */
        <div className="space-y-6">
          {/* Barra Superior do Documento (Ações) */}
          <div className="bg-almox-papel-2 border border-almox-tinta p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMode('list')}
              icon="arrow-left"
            >
              VOLTAR PARA A LISTA
            </Button>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleAddBelowMinItems}
                icon="plus"
                title="Adiciona todos os materiais em alerta com quantidade sugerida"
              >
                ADICIONAR ITENS ABAIXO DO MÍNIMO
              </Button>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => window.print()}
                icon="print"
              >
                IMPRIMIR A4
              </Button>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (activePurchaseId) {
                    const req = purchases.find((p) => p.id === activePurchaseId);
                    if (req) exportPurchaseRequestToExcel(req, materialsMap);
                  } else {
                    handleSaveDocument();
                  }
                }}
                icon="excel"
              >
                EXCEL
              </Button>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const reqToCopy: PurchaseRequest = {
                    id: activePurchaseId || 'temp',
                    number: docNumber,
                    date: `${dateStr}T${new Date().toTimeString().slice(0, 8)}`,
                    requester,
                    department,
                    priority,
                    desiredDate,
                    suggestedSupplier,
                    justification,
                    status,
                    items,
                  };
                  handleCopySummary(reqToCopy);
                }}
                icon="share"
                title="Copiar resumo formatado para colar diretamente no WhatsApp ou E-mail"
              >
                COPIAR RESUMO
              </Button>

              <Button
                variant="primary"
                size="sm"
                onClick={() => handleSaveDocument()}
                isLoading={isSubmitting}
                icon="check"
              >
                SALVAR SOLICITAÇÃO
              </Button>
            </div>
          </div>

          {/* TRILHO DE TRAMITAÇÃO HORIZONTAL (5 ESTAÇÕES) */}
          <div className="print:hidden">
            <PurchaseTrack
              currentStatus={status}
              onSelectStation={(st) => setStatus(st)}
            />
          </div>

          {/* FOLHA OFICIAL DO DOCUMENTO (FORMATO A4 MONOCROMÁTICO COM BORDA DUPLA) */}
          <div className="relative bg-almox-papel-2 border-2 border-almox-tinta p-6 sm:p-10 shadow-card print:border-2 print:border-black print:p-6 print:shadow-none">
            {/* Furo de arquivador de folhas mecânico no topo central */}
            <div className="absolute top-3 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none">
              <div className="w-3.5 h-3.5 rounded-full border-2 border-almox-tinta bg-almox-papel shadow-inner" />
            </div>

            {/* Cabeçalho do Documento Oficial */}
            <div className="border-b-2 border-almox-tinta pb-5 mb-6 pt-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs uppercase tracking-widest font-bold text-almox-aco">
                      SISTEMA DE CONTROLE DE MATERIAIS — {settings.companyName || 'ALMOX'}
                    </span>
                  </div>
                  <h1 className="font-display font-semibold text-2xl sm:text-3xl text-almox-tinta uppercase tracking-tight">
                    SOLICITAÇÃO DE COMPRA DE MATERIAIS
                  </h1>
                  <p className="font-mono text-xs text-almox-aco mt-0.5">
                    DEPARTAMENTO DE SUPRIMENTOS & ALMOXARIFADO CENTRAL
                  </p>
                </div>

                <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
                  <Stamp
                    label={status.toUpperCase()}
                    variant={getStatusStampVariant(status)}
                    size="md"
                    angle={-2}
                  />
                  <div className="font-mono text-lg font-black text-almox-tinta mt-1">
                    {docNumber}
                  </div>
                  <div className="print:hidden flex items-center gap-1.5 mt-1">
                    <span className="font-mono text-[11px] text-almox-aco uppercase">Status:</span>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as PurchaseStatus)}
                      className="font-mono text-xs font-bold border border-almox-tinta py-0.5 px-2 bg-almox-papel text-almox-tinta focus:outline-none uppercase"
                    >
                      <option value="Rascunho">Rascunho</option>
                      <option value="Enviada">Enviada</option>
                      <option value="Aprovada">Aprovada</option>
                      <option value="Comprada">Comprada</option>
                      <option value="Recebida">Recebida</option>
                      <option value="Cancelada">Cancelada</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Informações da Solicitação em Grade Técnica */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-6 p-4 bg-almox-papel border border-almox-tinta text-xs font-mono">
                <div>
                  <label className="text-[10px] uppercase font-bold text-almox-aco block mb-1">
                    DATA DA SOLICITAÇÃO:
                  </label>
                  <input
                    type="date"
                    value={dateStr}
                    onChange={(e) => setDateStr(e.target.value)}
                    className="w-full h-8 px-2 bg-almox-papel-2 border border-almox-linha font-mono text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] uppercase font-bold text-almox-aco block mb-1">
                    SOLICITANTE:
                  </label>
                  <input
                    type="text"
                    value={requester}
                    onChange={(e) => setRequester(e.target.value)}
                    className="w-full h-8 px-2 bg-almox-papel-2 border border-almox-linha font-sans text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] uppercase font-bold text-almox-aco block mb-1">
                    SETOR / DEPARTAMENTO:
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full h-8 px-2 bg-almox-papel-2 border border-almox-linha font-sans text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] uppercase font-bold text-almox-aco block mb-1">
                    PRIORIDADE:
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as PurchasePriority)}
                    className="w-full h-8 px-2 bg-almox-papel-2 border border-almox-linha font-display uppercase font-bold text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
                  >
                    <option value="Baixa">Baixa</option>
                    <option value="Normal">Normal</option>
                    <option value="Urgente">Urgente</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] uppercase font-bold text-almox-aco block mb-1">
                    DATA DESEJADA:
                  </label>
                  <input
                    type="date"
                    value={desiredDate}
                    onChange={(e) => setDesiredDate(e.target.value)}
                    className="w-full h-8 px-2 bg-almox-papel-2 border border-almox-linha font-mono text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="text-[10px] uppercase font-bold text-almox-aco block mb-1">
                    FORNECEDOR SUGERIDO:
                  </label>
                  <input
                    type="text"
                    value={suggestedSupplier}
                    onChange={(e) => setSuggestedSupplier(e.target.value)}
                    placeholder="Nome do fornecedor cotado ou recomendado"
                    className="w-full h-8 px-2 bg-almox-papel-2 border border-almox-linha font-sans text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Barra de Inclusão Manual de Itens */}
            <div className="mb-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-3 bg-almox-papel border border-almox-tinta print:hidden font-mono text-xs">
              <span className="font-bold text-almox-tinta shrink-0 uppercase text-[11px]">
                Adicionar Material:
              </span>
              <select
                value={selectedNewMaterialId}
                onChange={(e) => setSelectedNewMaterialId(e.target.value)}
                className="flex-1 h-8 px-2 bg-almox-papel-2 border border-almox-linha text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
              >
                <option value="">Selecione um material do estoque...</option>
                {materials
                  .filter((m) => m.active)
                  .map((m) => {
                    const comp = computedMap.get(m.id);
                    return (
                      <option key={m.id} value={m.id}>
                        [{m.code}] {m.name} (Saldo: {comp?.currentStock ?? 0} {m.unit} | Mín: {m.minStock})
                      </option>
                    );
                  })}
              </select>
              <Button
                variant="primary"
                size="sm"
                onClick={handleAddItem}
                disabled={!selectedNewMaterialId}
                icon="plus"
              >
                ADICIONAR
              </Button>
            </div>

            {/* Tabela de Itens da Solicitação em Livro-Razão Pautado */}
            <div className="overflow-x-auto mb-6">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr className="border-y-2 border-almox-tinta bg-almox-papel text-almox-tinta uppercase text-[11px] font-bold">
                    <th className="py-2.5 px-3 text-center w-12">#</th>
                    <th className="py-2.5 px-3">CÓDIGO</th>
                    <th className="py-2.5 px-4 min-w-[200px] font-sans font-semibold">MATERIAL / ESPECIFICAÇÃO</th>
                    <th className="py-2.5 px-2 text-center">UN</th>
                    <th className="py-2.5 px-3 text-right">SALDO</th>
                    <th className="py-2.5 px-3 text-right">MÍNIMO</th>
                    <th className="py-2.5 px-3 text-right bg-almox-papel-3 font-bold">
                      QTD SOLICITADA
                    </th>
                    <th className="py-2.5 px-3 text-right">CUSTO UNIT. (R$)</th>
                    <th className="py-2.5 px-4 text-right">TOTAL (R$)</th>
                    <th className="py-2.5 px-2 text-center print:hidden"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-almox-linha">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-10 text-center text-almox-aco font-sans">
                        Nenhum item adicionado a esta solicitação. Use a barra acima para incluir materiais.
                      </td>
                    </tr>
                  ) : (
                    items.map((item, index) => {
                      const mat = materialsMap.get(item.materialId);
                      const comp = computedMap.get(item.materialId);
                      const lineTotal = (item.quantity || 0) * (item.estimatedUnitCost || 0);

                      return (
                        <tr key={item.materialId} className="hover:bg-almox-papel transition-colors">
                          <td className="py-2.5 px-3 text-center font-bold text-almox-aco">
                            {String(index + 1).padStart(2, '0')}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-almox-tinta">
                            {mat?.code || '-'}
                          </td>
                          <td className="py-2.5 px-4 font-sans">
                            <span className="font-semibold text-almox-tinta block">{mat?.name}</span>
                            {item.notes && (
                              <input
                                type="text"
                                value={item.notes}
                                onChange={(e) =>
                                  handleUpdateItem(index, { notes: e.target.value })
                                }
                                placeholder="Observações do item..."
                                className="w-full text-[11px] text-almox-aco border-b border-dashed border-almox-linha focus:border-almox-tinta focus:outline-none bg-transparent mt-0.5"
                              />
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold uppercase text-almox-aco">
                            {mat?.unit || 'un'}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-almox-aco">
                            {formatNumber(comp?.currentStock ?? 0)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-almox-aco">
                            {formatNumber(mat?.minStock ?? 0)}
                          </td>
                          <td className="py-2.5 px-3 text-right bg-almox-papel-3/50 tabular-nums">
                            <span className="hidden print:inline font-bold text-almox-tinta">
                              {formatNumber(item.quantity)}
                            </span>
                            <input
                              type="number"
                              min="1"
                              step="1"
                              value={item.quantity}
                              onChange={(e) =>
                                handleUpdateItem(index, {
                                  quantity: Math.max(1, parseLocaleNumber(e.target.value, 1)),
                                })
                              }
                              className="w-20 h-7 px-1.5 text-right font-bold text-almox-tinta border border-almox-tinta bg-almox-papel focus:outline-none print:hidden tabular-nums"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            <span className="hidden print:inline font-medium text-almox-tinta">
                              {formatCurrency(item.estimatedUnitCost)}
                            </span>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={item.estimatedUnitCost}
                              onChange={(e) =>
                                handleUpdateItem(index, {
                                  estimatedUnitCost: Math.max(
                                    0,
                                    parseLocaleNumber(e.target.value, 0)
                                  ),
                                })
                              }
                              className="w-24 h-7 px-1.5 text-right text-almox-tinta border border-almox-linha bg-almox-papel focus:border-almox-tinta focus:outline-none print:hidden tabular-nums"
                            />
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-almox-tinta tabular-nums">
                            {formatCurrency(lineTotal)}
                          </td>
                          <td className="py-2.5 px-2 text-center print:hidden">
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(index)}
                              className="p-1 text-almox-aco hover:text-almox-status-critico transition-colors"
                              title="Remover item da solicitação"
                            >
                              <Icon name="trash" size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Total Geral da Solicitação */}
            <div className="flex justify-end mb-6 font-mono">
              <div className="p-4 bg-almox-papel border-2 border-almox-tinta text-right min-w-[260px]">
                <span className="text-[10px] text-almox-aco uppercase font-bold tracking-wider block">
                  VALOR ESTIMADO TOTAL
                </span>
                <span className="text-2xl font-black text-almox-tinta tabular-nums font-mono">
                  {formatCurrency(totalDocumentValue)}
                </span>
              </div>
            </div>

            {/* Justificativa da Compra */}
            <div className="mb-8 p-4 bg-almox-papel border border-almox-tinta font-mono text-xs">
              <label className="block text-[10px] uppercase font-bold text-almox-aco tracking-wider mb-1.5">
                JUSTIFICATIVA DA SOLICITAÇÃO DE COMPRA:
              </label>
              <textarea
                rows={3}
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                placeholder="Descreva a finalidade desta aquisição, urgência ou projetos envolvidos..."
                className="w-full bg-almox-papel-2 border border-almox-linha p-2 text-xs text-almox-tinta font-sans focus:border-almox-tinta focus:outline-none"
              />
            </div>

            {/* 3 Assinaturas Oficiais para Impressão A4 */}
            <div className="pt-8 border-t-2 border-almox-tinta grid grid-cols-1 sm:grid-cols-3 gap-8 text-center font-mono">
              <div>
                <div className="border-b border-almox-tinta mx-auto w-3/4 mb-2"></div>
                <p className="text-xs font-bold text-almox-tinta uppercase">
                  {requester || 'SOLICITANTE'}
                </p>
                <p className="text-[10px] text-almox-aco uppercase">RESPONSÁVEL PELA REQUISIÇÃO</p>
              </div>

              <div>
                <div className="border-b border-almox-tinta mx-auto w-3/4 mb-2"></div>
                <p className="text-xs font-bold text-almox-tinta uppercase">GERÊNCIA / DIRETORIA</p>
                <p className="text-[10px] text-almox-aco uppercase">APROVAÇÃO ORÇAMENTÁRIA</p>
              </div>

              <div>
                <div className="border-b border-almox-tinta mx-auto w-3/4 mb-2"></div>
                <p className="text-xs font-bold text-almox-tinta uppercase">SETOR DE COMPRAS</p>
                <p className="text-[10px] text-almox-aco uppercase">COTAÇÃO & EFETIVAÇÃO</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE RECEBIMENTO COM ENTRADA AUTOMÁTICA */}
      {receiveModalOpen && receivePurchaseTarget && (
        <Modal
          isOpen={receiveModalOpen}
          onClose={() => setReceiveModalOpen(false)}
          title={`CONFIRMAR RECEBIMENTO — ${receivePurchaseTarget.number}`}
          subtitle="REGISTRO DE ENTREGA FÍSICA E INCORPORAÇÃO AO LIVRO DE ESTOQUE"
          maxWidth="md"
        >
          <div className="space-y-4 font-mono text-xs">
            <div className="p-3 bg-almox-papel border-2 border-almox-status-ok flex items-start gap-3">
              <Icon name="package" size={20} className="text-almox-status-ok shrink-0 mt-0.5" />
              <p className="text-xs text-almox-tinta leading-relaxed font-sans">
                Você está marcando a solicitação <strong>{receivePurchaseTarget.number}</strong> como <strong>Recebida</strong>.
              </p>
            </div>

            <div className="p-4 bg-almox-papel border border-almox-tinta space-y-3">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoGenerateMovements}
                  onChange={(e) => setAutoGenerateMovements(e.target.checked)}
                  className="w-4 h-4 text-almox-tinta rounded-none border-almox-tinta focus:ring-0 mt-0.5"
                />
                <div>
                  <span className="text-xs font-bold text-almox-tinta uppercase block">
                    Lançar entradas automaticamente no estoque
                  </span>
                  <span className="text-[11px] text-almox-aco block mt-0.5 font-sans">
                    Gera movimentações de entrada para todos os {receivePurchaseTarget.items.length} itens desta solicitação, atualizando os saldos instantaneamente.
                  </span>
                </div>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-almox-linha">
              <Button
                variant="ghost"
                size="md"
                onClick={() => setReceiveModalOpen(false)}
              >
                CANCELAR
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={confirmReceive}
                icon="check"
              >
                CONFIRMAR RECEBIMENTO
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Confirmação de Exclusão de Solicitação */}
      {purchaseToDelete && (
        <ConfirmDialog
          isOpen={!!purchaseToDelete}
          title="Excluir Solicitação de Compra"
          message={`Tem certeza que deseja excluir a solicitação ${purchaseToDelete.number}? Esta ação não poderá ser desfeita.`}
          confirmLabel="Excluir Solicitação"
          onConfirm={() => {
            deletePurchaseRequest(purchaseToDelete.id);
            setPurchaseToDelete(null);
          }}
          onCancel={() => setPurchaseToDelete(null)}
        />
      )}
    </div>
  );
};
