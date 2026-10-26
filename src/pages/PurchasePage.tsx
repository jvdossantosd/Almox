import React, { useState, useEffect, useMemo } from 'react';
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
import {
  PurchaseStatusBadge,
  PriorityBadge,
} from '../components/common/StatusBadge';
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
import {
  Plus,
  Search,
  Printer,
  FileSpreadsheet,
  Copy,
  Trash2,
  Edit,
  CheckCircle2,
  Truck,
  Sparkles,
  Building2,
  X,
  MessageSquareShare,
  Layers,
} from 'lucide-react';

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

  // Ao abrir com ?nova=true ou sessionStorage
  useEffect(() => {
    if (searchParams.get('nova') === 'true') {
      handleCreateNew();
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  const handleCreateNew = () => {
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
  };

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
      showToast(`${newItems.length} itens abaixo do mínimo adicionados!`);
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

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      {/* MODO LISTA DE SOLICITAÇÕES */}
      {mode === 'list' ? (
        <>
          {/* Cabeçalho da Lista */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sige border border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 font-display">
                Solicitações de Compra
              </h1>
              <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                Controle de requisições oficiais, aprovações e recebimento de mercadorias
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handleGenerateBySupplier}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-900 text-xs sm:text-sm font-semibold transition-colors"
                title="Gera uma solicitação separada para cada fornecedor dos itens com reposição necessária"
              >
                <Layers size={16} className="text-purple-700" />
                <span>Gerar por Fornecedor (Auto)</span>
              </button>

              <button
                onClick={handleCreateNew}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-sige-purple text-white hover:bg-purple-800 text-xs sm:text-sm font-semibold shadow-md transition-colors"
              >
                <Plus size={16} />
                <span>Nova Solicitação</span>
              </button>
            </div>
          </div>

          {/* Barra de Filtros */}
          <div className="bg-white p-4 rounded-2xl shadow-sige border border-gray-100 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por número, solicitante, departamento..."
                className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'TODOS' | PurchaseStatus)}
                className="py-2 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs sm:text-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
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
          <div className="bg-white rounded-2xl shadow-sige border border-gray-200/80 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-gray-100/80 border-b border-gray-200 text-gray-700 uppercase tracking-wider text-[11px] font-semibold">
                    <th className="py-3.5 px-4 font-mono">Número</th>
                    <th className="py-3.5 px-3">Data</th>
                    <th className="py-3.5 px-4">Solicitante / Setor</th>
                    <th className="py-3.5 px-3">Prioridade</th>
                    <th className="py-3.5 px-3 text-center">Itens</th>
                    <th className="py-3.5 px-4 text-right">Valor Estimado</th>
                    <th className="py-3.5 px-4 text-center">Status</th>
                    <th className="py-3.5 px-4 text-center">Fluxo / Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredPurchases.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-gray-500">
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
                        <tr key={req.id} className="hover:bg-purple-50/20 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-purple-950">
                            {req.number}
                          </td>
                          <td className="py-3 px-3 text-gray-600 whitespace-nowrap">
                            {formatDate(req.date)}
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-semibold text-gray-900 block">{req.requester}</span>
                            <span className="text-[11px] text-gray-400">{req.department}</span>
                          </td>
                          <td className="py-3 px-3">
                            <PriorityBadge priority={req.priority} />
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-gray-700">
                            {req.items.length}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-gray-900">
                            {formatCurrency(totalVal)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <PurchaseStatusBadge status={req.status} />
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {/* Botões do Fluxo de Status */}
                              {req.status === 'Rascunho' && (
                                <button
                                  onClick={() => handleAdvanceStatus(req, 'Enviada')}
                                  className="px-2 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-lg text-xs font-semibold"
                                  title="Enviar para aprovação"
                                >
                                  Enviar
                                </button>
                              )}
                              {req.status === 'Enviada' && (
                                <button
                                  onClick={() => handleAdvanceStatus(req, 'Aprovada')}
                                  className="px-2 py-1 bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 rounded-lg text-xs font-semibold"
                                  title="Aprovar solicitação"
                                >
                                  Aprovar
                                </button>
                              )}
                              {req.status === 'Aprovada' && (
                                <button
                                  onClick={() => handleAdvanceStatus(req, 'Comprada')}
                                  className="px-2 py-1 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 rounded-lg text-xs font-semibold"
                                  title="Marcar como comprada"
                                >
                                  Comprar
                                </button>
                              )}
                              {req.status === 'Comprada' && (
                                <button
                                  onClick={() => handleAdvanceStatus(req, 'Recebida')}
                                  className="px-2 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-semibold"
                                  title="Marcar como recebida e dar entrada no estoque"
                                >
                                  Receber
                                </button>
                              )}

                              {/* Ações: Ver/Editar, Duplicar, Excel, Excluir */}
                              <button
                                onClick={() => handleEditPurchase(req)}
                                className="p-1 rounded-lg text-gray-400 hover:text-purple-700 hover:bg-purple-50"
                                title="Ver / Editar documento oficial"
                              >
                                <Edit size={15} />
                              </button>

                              <button
                                onClick={() => duplicatePurchaseRequest(req.id)}
                                className="p-1 rounded-lg text-gray-400 hover:text-blue-700 hover:bg-blue-50"
                                title="Duplicar solicitação"
                              >
                                <Copy size={15} />
                              </button>

                              <button
                                onClick={() =>
                                  exportPurchaseRequestToExcel(req, materialsMap)
                                }
                                className="p-1 rounded-lg text-gray-400 hover:text-emerald-700 hover:bg-emerald-50"
                                title="Exportar para Excel"
                              >
                                <FileSpreadsheet size={15} />
                              </button>

                              <button
                                onClick={() => handleCopySummary(req)}
                                className="p-1 rounded-lg text-gray-400 hover:text-emerald-600 hover:bg-emerald-50"
                                title="Copiar resumo formatado para WhatsApp ou E-mail"
                              >
                                <MessageSquareShare size={15} />
                              </button>

                              {req.status !== 'Recebida' && (
                                <button
                                  onClick={() => setPurchaseToDelete(req)}
                                  className="p-1 rounded-lg text-gray-400 hover:text-red-700 hover:bg-red-50"
                                  title="Excluir solicitação"
                                >
                                  <Trash2 size={15} />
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

            <div className="bg-gray-50 px-4 py-3 border-t border-gray-200 text-xs text-gray-500">
              {filteredPurchases.length} solicitações cadastradas
            </div>
          </div>
        </>
      ) : (
        /* MODO EDITOR EM FORMATO DE DOCUMENTO OFICIAL A4 */
        <div className="space-y-5">
          {/* Barra Superior do Documento (Ações) */}
          <div className="bg-white p-4 rounded-2xl shadow-sige border border-gray-100 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <button
              onClick={() => setMode('list')}
              className="text-xs sm:text-sm font-semibold text-gray-600 hover:text-gray-900 flex items-center gap-1.5"
            >
              ← Voltar para a lista
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAddBelowMinItems}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 text-xs font-semibold transition-colors"
                title="Adiciona todos os materiais em alerta com quantidade sugerida"
              >
                <Sparkles size={15} />
                <span>Adicionar itens abaixo do mínimo</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 text-xs font-semibold transition-colors"
              >
                <Printer size={15} />
                <span>Imprimir A4</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (activePurchaseId) {
                    const req = purchases.find((p) => p.id === activePurchaseId);
                    if (req) exportPurchaseRequestToExcel(req, materialsMap);
                  } else {
                    handleSaveDocument();
                  }
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 text-xs font-semibold transition-colors"
              >
                <FileSpreadsheet size={15} className="text-emerald-600" />
                <span>Excel</span>
              </button>

              <button
                type="button"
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
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 text-xs font-semibold transition-colors"
                title="Copiar resumo formatado para colar diretamente no WhatsApp ou E-mail"
              >
                <MessageSquareShare size={15} className="text-emerald-600" />
                <span>Copiar Resumo (WhatsApp)</span>
              </button>

              <button
                type="button"
                onClick={() => handleSaveDocument()}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-sige-purple hover:bg-purple-800 text-white text-xs sm:text-sm font-bold shadow-md transition-colors"
              >
                <CheckCircle2 size={16} />
                <span>Salvar Solicitação</span>
              </button>
            </div>
          </div>

          {/* FOLHA OFICIAL DO DOCUMENTO (FORMATO A4) */}
          <div className="bg-white p-6 sm:p-10 rounded-2xl shadow-sige border border-gray-200/90 print:border-none print:shadow-none print:p-0">
            {/* Cabeçalho do Documento */}
            <div className="border-b-2 border-purple-900/60 pb-5 mb-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-purple-900 text-white flex items-center justify-center font-bold text-lg shadow-sm">
                    <Building2 size={26} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold font-display text-gray-900">
                      {settings.companyName || 'TechLog Soluções & Materiais Ltda.'}
                    </h2>
                    <p className="text-xs text-gray-500">
                      Departamento de Suprimentos & Almoxarifado Central
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs uppercase tracking-widest text-purple-800 font-bold block">
                    Documento Interno
                  </span>
                  <div className="text-2xl font-black font-mono text-purple-950 mt-0.5">
                    {docNumber}
                  </div>
                  <div className="mt-1 flex items-center justify-end gap-2">
                    <span className="text-xs text-gray-500">Status:</span>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as PurchaseStatus)}
                      className="text-xs font-bold rounded-lg border border-purple-200 py-1 px-2 bg-purple-50 text-purple-900 focus:outline-none"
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

              {/* Informações da Solicitação */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6 p-4 bg-gray-50/70 border border-gray-200 rounded-xl text-xs">
                <div>
                  <label className="text-gray-500 font-medium block mb-1">Data da Solicitação:</label>
                  <input
                    type="date"
                    value={dateStr}
                    onChange={(e) => setDateStr(e.target.value)}
                    className="w-full bg-white border border-gray-300 rounded-lg p-1.5 font-semibold text-gray-800"
                  />
                </div>

                <div>
                  <label className="text-gray-500 font-medium block mb-1">Solicitante:</label>
                  <input
                    type="text"
                    value={requester}
                    onChange={(e) => setRequester(e.target.value)}
                    className="w-full bg-white border border-gray-300 rounded-lg p-1.5 font-semibold text-gray-800"
                  />
                </div>

                <div>
                  <label className="text-gray-500 font-medium block mb-1">Setor / Departamento:</label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full bg-white border border-gray-300 rounded-lg p-1.5 font-semibold text-gray-800"
                  />
                </div>

                <div>
                  <label className="text-gray-500 font-medium block mb-1">Prioridade:</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as PurchasePriority)}
                    className="w-full bg-white border border-gray-300 rounded-lg p-1.5 font-semibold text-gray-800"
                  >
                    <option value="Baixa">Baixa</option>
                    <option value="Normal">Normal</option>
                    <option value="Urgente">Urgente</option>
                  </select>
                </div>

                <div>
                  <label className="text-gray-500 font-medium block mb-1">Data Desejada:</label>
                  <input
                    type="date"
                    value={desiredDate}
                    onChange={(e) => setDesiredDate(e.target.value)}
                    className="w-full bg-white border border-gray-300 rounded-lg p-1.5 font-semibold text-gray-800"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="text-gray-500 font-medium block mb-1">Fornecedor Sugerido:</label>
                  <input
                    type="text"
                    value={suggestedSupplier}
                    onChange={(e) => setSuggestedSupplier(e.target.value)}
                    placeholder="Nome do fornecedor cotado ou recomendado"
                    className="w-full bg-white border border-gray-300 rounded-lg p-1.5 font-semibold text-gray-800"
                  />
                </div>
              </div>
            </div>

            {/* Barra de Inclusão Manual de Itens */}
            <div className="mb-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 p-3 bg-purple-50/50 border border-purple-100 rounded-xl print:hidden">
              <span className="text-xs font-bold text-purple-900 shrink-0">
                Adicionar Material:
              </span>
              <select
                value={selectedNewMaterialId}
                onChange={(e) => setSelectedNewMaterialId(e.target.value)}
                className="flex-1 py-1.5 px-3 bg-white border border-purple-200 rounded-lg text-xs"
              >
                <option value="">Selecione um material do estoque...</option>
                {materials
                  .filter((m) => m.active)
                  .map((m) => {
                    const comp = computedMap.get(m.id);
                    return (
                      <option key={m.id} value={m.id}>
                        {m.code} - {m.name} (Saldo: {comp?.currentStock ?? 0} {m.unit} | Mín: {m.minStock})
                      </option>
                    );
                  })}
              </select>
              <button
                type="button"
                onClick={handleAddItem}
                disabled={!selectedNewMaterialId}
                className="px-3.5 py-1.5 bg-sige-purple text-white text-xs font-semibold rounded-lg hover:bg-purple-800 disabled:bg-gray-300"
              >
                + Adicionar Item
              </button>
            </div>

            {/* Tabela de Itens da Solicitação */}
            <div className="overflow-x-auto mb-6">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-100 border-y border-gray-300 text-gray-700 uppercase font-semibold text-[11px]">
                    <th className="py-2.5 px-3 text-center">Item</th>
                    <th className="py-2.5 px-3 font-mono">Código</th>
                    <th className="py-2.5 px-4 min-w-[180px]">Material</th>
                    <th className="py-2.5 px-2 text-center">Un.</th>
                    <th className="py-2.5 px-3 text-right">Saldo Atual</th>
                    <th className="py-2.5 px-3 text-right">Mínimo</th>
                    <th className="py-2.5 px-3 text-right font-bold text-purple-900 bg-purple-50/70">
                      Qtd. Solicitada
                    </th>
                    <th className="py-2.5 px-3 text-right">Custo Unit. (R$)</th>
                    <th className="py-2.5 px-4 text-right">Total (R$)</th>
                    <th className="py-2.5 px-2 text-center print:hidden">Remover</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-10 text-center text-gray-400">
                        Nenhum item adicionado a esta solicitação. Use o botão acima para adicionar.
                      </td>
                    </tr>
                  ) : (
                    items.map((item, index) => {
                      const mat = materialsMap.get(item.materialId);
                      const comp = computedMap.get(item.materialId);
                      const lineTotal = (item.quantity || 0) * (item.estimatedUnitCost || 0);

                      return (
                        <tr key={item.materialId} className="hover:bg-gray-50/60">
                          <td className="py-2.5 px-3 text-center font-bold text-gray-500">
                            {index + 1}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-medium text-gray-700">
                            {mat?.code || '-'}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="font-semibold text-gray-900 block">{mat?.name}</span>
                            {item.notes && (
                              <input
                                type="text"
                                value={item.notes}
                                onChange={(e) =>
                                  handleUpdateItem(index, { notes: e.target.value })
                                }
                                placeholder="Observações do item..."
                                className="w-full text-[11px] text-gray-500 border-b border-dashed border-gray-300 focus:outline-none bg-transparent mt-0.5"
                              />
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono text-gray-600">
                            {mat?.unit || 'un'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-medium text-gray-600">
                            {formatNumber(comp?.currentStock ?? 0)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-medium text-gray-600">
                            {formatNumber(mat?.minStock ?? 0)}
                          </td>
                          <td className="py-2.5 px-3 text-right bg-purple-50/40 tabular-nums">
                            <span className="hidden print:inline font-bold">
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
                              className="w-20 px-2 py-1 text-right font-bold text-purple-950 border border-purple-300 rounded focus:outline-none bg-white print:hidden tabular-nums"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            <span className="hidden print:inline font-medium">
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
                              className="w-24 px-2 py-1 text-right font-medium text-gray-800 border border-gray-300 rounded focus:outline-none bg-white print:hidden tabular-nums"
                            />
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-gray-900 tabular-nums">
                            {formatCurrency(lineTotal)}
                          </td>
                          <td className="py-2.5 px-2 text-center print:hidden">
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(index)}
                              className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                              title="Remover item da solicitação"
                            >
                              <X size={15} />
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
            <div className="flex justify-end mb-6">
              <div className="p-4 bg-purple-50 border border-purple-200 rounded-xl text-right min-w-[240px]">
                <span className="text-xs text-purple-900 uppercase font-semibold block">
                  Valor Estimado Total
                </span>
                <span className="text-2xl font-black text-purple-950 font-display">
                  {formatCurrency(totalDocumentValue)}
                </span>
              </div>
            </div>

            {/* Justificativa da Compra */}
            <div className="mb-8 p-4 bg-gray-50 border border-gray-200 rounded-xl">
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Justificativa da Solicitação de Compra:
              </label>
              <textarea
                rows={3}
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                placeholder="Descreva a finalidade desta aquisição, urgência ou projetos envolvidos..."
                className="w-full bg-white border border-gray-300 rounded-lg p-2.5 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* 3 Assinaturas Oficiais (Solicitante, Aprovação, Compras) */}
            <div className="pt-8 border-t border-gray-300 grid grid-cols-1 sm:grid-cols-3 gap-8 text-center">
              <div>
                <div className="border-b border-gray-400 mx-auto w-3/4 mb-2"></div>
                <p className="text-xs font-bold text-gray-800">
                  {requester || 'Solicitante'}
                </p>
                <p className="text-[10px] text-gray-500">Responsável pela Requisição</p>
              </div>

              <div>
                <div className="border-b border-gray-400 mx-auto w-3/4 mb-2"></div>
                <p className="text-xs font-bold text-gray-800">Gerência / Diretoria</p>
                <p className="text-[10px] text-gray-500">Aprovação Orçamentária</p>
              </div>

              <div>
                <div className="border-b border-gray-400 mx-auto w-3/4 mb-2"></div>
                <p className="text-xs font-bold text-gray-800">Setor de Compras</p>
                <p className="text-[10px] text-gray-500">Cotação & Efetivação</p>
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
          title={`Confirmar Recebimento (${receivePurchaseTarget.number})`}
          subtitle="A mercadoria foi entregue pelos fornecedores"
          maxWidth="md"
        >
          <div className="space-y-4">
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3">
              <Truck className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <p className="text-xs text-emerald-900 leading-relaxed">
                Você está marcando a solicitação <strong>{receivePurchaseTarget.number}</strong> como <strong>Recebida</strong>.
              </p>
            </div>

            <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl space-y-3">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoGenerateMovements}
                  onChange={(e) => setAutoGenerateMovements(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded border-gray-300 focus:ring-emerald-500 mt-0.5"
                />
                <div>
                  <span className="text-sm font-bold text-gray-900 block">
                    Lançar entradas automaticamente no estoque
                  </span>
                  <span className="text-xs text-gray-500 block mt-0.5">
                    Gera movimentações de entrada para todos os {receivePurchaseTarget.items.length} itens desta solicitação, atualizando os saldos instantaneamente.
                  </span>
                </div>
              </label>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={() => setReceiveModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmReceive}
                className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md"
              >
                Confirmar Recebimento
              </button>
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
