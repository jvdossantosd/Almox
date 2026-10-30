import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useInventoryStore,
  useComputedMaterials,
} from '../store/useInventoryStore';
import { toInputDateFormat } from '../lib/formatters';
import {
  calculateConsumptionMetrics,
  calculateSuggestedPurchaseByConsumption,
  groupItemsBySupplier,
} from '../lib/calculations';
import { Button } from '../components/ui/Button';
import { Icon } from '../components/common/Icon';
import { ShelfTag } from '../components/ui/ShelfTag';
import { PageHeader } from '../components/layout/PageHeader';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

export const ReplenishmentPage: React.FC = () => {
  const navigate = useNavigate();
  const settings = useInventoryStore((state) => state.settings);
  const movements = useInventoryStore((state) => state.movements);
  const materials = useInventoryStore((state) => state.materials);
  const addPurchaseRequest = useInventoryStore((state) => state.addPurchaseRequest);
  const showToast = useInventoryStore((state) => state.showToast);
  const computedList = useComputedMaterials();

  // Filtro de severidade clicável pelos 3 contadores
  const [selectedSeverity, setSelectedSeverity] = useState<
    'TODOS' | 'Zerado' | 'Crítico' | 'Baixo'
  >('TODOS');
  const [selectedCategory, setSelectedCategory] = useState<string>('TODAS');
  const [selectedSupplier, setSelectedSupplier] = useState<string>('TODOS');
  const [sortBy, setSortBy] = useState<'urgency' | 'status' | 'consumption' | 'volume'>('urgency');
  const [coverageTargetDays, setCoverageTargetDays] = useState<number>(30);
  const [showCharts, setShowCharts] = useState<boolean>(false);

  // Seleção de itens por checkbox
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Contadores globais
  const zeroList = computedList.filter((c) => c.status === 'Zerado');
  const criticalList = computedList.filter((c) => c.status === 'Crítico');
  const lowList = computedList.filter((c) => c.status === 'Baixo');
  const okList = computedList.filter((c) => c.status === 'OK');

  // Cálculo de Métricas de Consumo e Cobertura Inteligente
  const enrichedAlertItems = useMemo(() => {
    return computedList
      .filter((c) => c.needsReplenishment)
      .filter((c) => {
        if (selectedSeverity !== 'TODOS' && c.status !== selectedSeverity) return false;
        if (selectedCategory !== 'TODAS' && c.material.category !== selectedCategory) return false;
        if (selectedSupplier !== 'TODOS' && c.material.defaultSupplier !== selectedSupplier) return false;
        return true;
      })
      .map((item) => {
        const consumption = calculateConsumptionMetrics(
          item.material.id,
          movements,
          item.currentStock
        );
        const smartPurchaseQty = calculateSuggestedPurchaseByConsumption(
          item.currentStock,
          item.material.minStock,
          consumption.dailyConsumption,
          coverageTargetDays,
          item.material.unit
        );
        // Usa a maior sugestão entre o fator de segurança e a projeção de consumo
        const finalSuggestedQty = Math.max(item.suggestedPurchaseQty, smartPurchaseQty);

        return {
          ...item,
          consumption,
          smartPurchaseQty: finalSuggestedQty,
        };
      })
      .sort((a, b) => {
        if (sortBy === 'urgency') {
          return b.consumption.urgencyScore - a.consumption.urgencyScore;
        }
        if (sortBy === 'status') {
          if (a.status === 'Zerado' && b.status !== 'Zerado') return -1;
          if (b.status === 'Zerado' && a.status !== 'Zerado') return 1;
          return a.ratio - b.ratio;
        }
        if (sortBy === 'consumption') {
          return b.consumption.dailyConsumption - a.consumption.dailyConsumption;
        }
        if (sortBy === 'volume') {
          return b.smartPurchaseQty - a.smartPurchaseQty;
        }
        return 0;
      });
  }, [computedList, movements, selectedSeverity, selectedCategory, selectedSupplier, sortBy, coverageTargetDays]);

  const alertItems = enrichedAlertItems;

  // Agrupamento para o quadro de prateleiras físicas
  const shelfZerados = useMemo(() => alertItems.filter((i) => i.status === 'Zerado'), [alertItems]);
  const shelfCriticos = useMemo(() => alertItems.filter((i) => i.status === 'Crítico'), [alertItems]);
  const shelfBaixos = useMemo(() => alertItems.filter((i) => i.status === 'Baixo'), [alertItems]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    if (selectedIds.size === alertItems.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(alertItems.map((item) => item.material.id)));
    }
  };

  const handleGeneratePurchase = () => {
    const idsToInclude = Array.from(selectedIds);
    sessionStorage.setItem('pendingPurchaseMaterialIds', JSON.stringify(idsToInclude));
    navigate('/compras?nova=true');
  };

  const handleGeneratePurchaseBySupplier = () => {
    const selectedList = computedList.filter((c) => selectedIds.has(c.material.id));
    if (selectedList.length === 0) return;

    const itemsToOrder = selectedList.map((c) => ({
      materialId: c.material.id,
      quantity: c.suggestedPurchaseQty > 0 ? c.suggestedPurchaseQty : 1,
      estimatedUnitCost: c.material.unitCost || 0,
      notes: `Reposição automática (Saldo: ${c.currentStock} / Mín: ${c.material.minStock})`,
    }));

    const grouped = groupItemsBySupplier(materials, itemsToOrder);
    let count = 0;

    grouped.forEach((groupItems, supplier) => {
      const hasCritical = groupItems.some((i) => {
        const comp = computedList.find((c) => c.material.id === i.materialId);
        return comp?.status === 'Zerado' || comp?.status === 'Crítico';
      });

      addPurchaseRequest({
        date: new Date().toISOString(),
        requester: 'Carlos Almoxarife',
        department: 'Almoxarifado',
        priority: hasCritical ? 'Urgente' : 'Normal',
        desiredDate: toInputDateFormat(new Date(Date.now() + 7 * 86400000)),
        suggestedSupplier: supplier !== 'Fornecedor Não Definido' ? supplier : '',
        justification: `Reposição de estoque gerada automaticamente para ${supplier}`,
        status: 'Rascunho',
        items: groupItems,
      });
      count++;
    });

    showToast(`${count} solicitações de compra geradas (separadas por fornecedor)!`, 'success');
    navigate('/compras');
  };

  // Gráficos Industriais
  const chartDataBar = useMemo(() => {
    return alertItems.slice(0, 7).map((item) => ({
      name: item.material.name.length > 18 ? item.material.name.slice(0, 18) + '...' : item.material.name,
      'Saldo Atual': item.currentStock,
      'Estoque Mínimo': item.material.minStock,
    }));
  }, [alertItems]);

  const chartDataPie = [
    { name: 'OK', value: okList.length, color: '#2F7D4F' },
    { name: 'Baixo', value: lowList.length, color: '#E08A00' },
    { name: 'Crítico', value: criticalList.length, color: '#D13B2E' },
    { name: 'Zerado', value: zeroList.length, color: '#181714' },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Cabeçalho da Página */}
      <PageHeader
        title="QUADRO DE REPOSIÇÃO"
        subtitle="MONITORAMENTO DE DEFASAGEM, COBERTURA POR DIAS E DISPARO DE COMPRAS"
        stamp="PRATELEIRAS"
        contextLine={`${alertItems.length} materiais em alerta de reposição`}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowCharts(!showCharts)}
              icon="sliders"
            >
              {showCharts ? 'OCULTAR GRÁFICOS' : 'VER GRÁFICOS'}
            </Button>
            {alertItems.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={selectAll}
                icon="check"
              >
                {selectedIds.size === alertItems.length ? 'DESMARCAR TODOS' : 'SELECIONAR TODOS'}
              </Button>
            )}
          </div>
        }
      />

      {/* 3 Contadores Industriais de Nível de Alerta */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Zerados */}
        <button
          type="button"
          onClick={() =>
            setSelectedSeverity((prev) => (prev === 'Zerado' ? 'TODOS' : 'Zerado'))
          }
          className={`p-4 border-2 transition-all text-left flex items-center justify-between ${
            selectedSeverity === 'Zerado'
              ? 'border-almox-tinta bg-almox-papel shadow-[3px_3px_0_var(--almox-tinta)]'
              : 'border-almox-linha bg-almox-papel-2 hover:border-almox-aco'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 border-2 border-almox-tinta hazard-stripes flex items-center justify-center">
              <span className="font-mono text-xs font-bold text-white bg-almox-tinta px-1">00</span>
            </div>
            <div>
              <p className="font-display font-bold text-xs uppercase tracking-wider text-almox-tinta">
                Materiais Zerados
              </p>
              <p className="font-mono text-[10px] text-almox-aco uppercase">Estoque nulo (0)</p>
            </div>
          </div>
          <div className="font-mono font-black text-2xl text-almox-tinta tabular-nums">
            {zeroList.length}
          </div>
        </button>

        {/* Críticos */}
        <button
          type="button"
          onClick={() =>
            setSelectedSeverity((prev) => (prev === 'Crítico' ? 'TODOS' : 'Crítico'))
          }
          className={`p-4 border-2 transition-all text-left flex items-center justify-between ${
            selectedSeverity === 'Crítico'
              ? 'border-almox-status-critico bg-almox-papel shadow-[3px_3px_0_var(--almox-status-critico)]'
              : 'border-almox-linha bg-almox-papel-2 hover:border-almox-status-critico'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 border-2 border-almox-status-critico bg-red-50 text-almox-status-critico flex items-center justify-center">
              <Icon name="warning" size={20} />
            </div>
            <div>
              <p className="font-display font-bold text-xs uppercase tracking-wider text-almox-status-critico">
                Materiais Críticos
              </p>
              <p className="font-mono text-[10px] text-almox-aco uppercase">Saldo ≤ 50% do mínimo</p>
            </div>
          </div>
          <div className="font-mono font-black text-2xl text-almox-status-critico tabular-nums">
            {criticalList.length}
          </div>
        </button>

        {/* Baixos */}
        <button
          type="button"
          onClick={() =>
            setSelectedSeverity((prev) => (prev === 'Baixo' ? 'TODOS' : 'Baixo'))
          }
          className={`p-4 border-2 transition-all text-left flex items-center justify-between ${
            selectedSeverity === 'Baixo'
              ? 'border-almox-status-baixo bg-almox-papel shadow-[3px_3px_0_var(--almox-status-baixo)]'
              : 'border-almox-linha bg-almox-papel-2 hover:border-almox-status-baixo'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 border-2 border-almox-status-baixo bg-amber-50 text-almox-status-baixo flex items-center justify-center">
              <Icon name="warning-circle" size={20} />
            </div>
            <div>
              <p className="font-display font-bold text-xs uppercase tracking-wider text-almox-status-baixo">
                Estoque Baixo
              </p>
              <p className="font-mono text-[10px] text-almox-aco uppercase">Saldo ≤ 100% do mínimo</p>
            </div>
          </div>
          <div className="font-mono font-black text-2xl text-almox-status-baixo tabular-nums">
            {lowList.length}
          </div>
        </button>
      </div>

      {/* Gráficos Opcionais (Top Críticos + Rosca de Distribuição) */}
      {showCharts && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 p-4 bg-almox-papel-2 border-2 border-almox-tinta animate-in fade-in duration-150">
          <div className="lg:col-span-2">
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-almox-tinta mb-1">
              DEFASAGEM DE ESTOQUE (SALDO VS MÍNIMO)
            </h3>
            <p className="font-mono text-[10px] text-almox-aco mb-3 uppercase">
              7 ITENS MAIS URGENTES EM RELAÇÃO AO PATAMAR DE SEGURANÇA
            </p>
            <div className="h-56 w-full font-mono text-xs">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartDataBar} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <XAxis type="number" tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={110} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="Saldo Atual" fill="#D13B2E" />
                  <Bar dataKey="Estoque Mínimo" fill="#181714" opacity={0.3} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="border-t lg:border-t-0 lg:border-l border-almox-linha pt-4 lg:pt-0 lg:pl-4">
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-almox-tinta mb-1">
              DISTRIBUIÇÃO DA SAÚDE DO ESTOQUE
            </h3>
            <p className="font-mono text-[10px] text-almox-aco mb-2 uppercase">
              PROPORÇÃO DOS STATUS GERAIS
            </p>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartDataPie}
                    cx="50%"
                    cy="50%"
                    innerRadius={35}
                    outerRadius={65}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {chartDataPie.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} stroke="#181714" strokeWidth={1} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-xs font-mono pt-2 border-t border-almox-linha">
              {chartDataPie.map((d) => (
                <div key={d.name} className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 border border-almox-tinta" style={{ backgroundColor: d.color }} />
                  <span className="text-almox-aco uppercase text-[10px]">{d.name}:</span>
                  <span className="font-bold text-almox-tinta">{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Barra de Filtros e Parâmetros Inteligentes */}
      <div className="bg-almox-papel-2 border border-almox-tinta p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-2">
          {/* Categoria */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="h-8 px-2.5 bg-almox-papel border border-almox-linha text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
          >
            <option value="TODAS">Todas as Categorias</option>
            {settings.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {/* Fornecedor */}
          <select
            value={selectedSupplier}
            onChange={(e) => setSelectedSupplier(e.target.value)}
            className="h-8 px-2.5 bg-almox-papel border border-almox-linha text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
          >
            <option value="TODOS">Todos os Fornecedores</option>
            {settings.suppliers.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          {/* Ordenação */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="h-8 px-2.5 bg-almox-papel border border-almox-tinta font-bold text-xs text-almox-tinta focus:outline-none"
          >
            <option value="urgency">Ordenar: Mais Urgentes (Cobertura)</option>
            <option value="status">Ordenar: Status Crítico Primeiro</option>
            <option value="consumption">Ordenar: Maior Consumo Diário</option>
            <option value="volume">Ordenar: Maior Volume de Compra</option>
          </select>

          {/* Meta de Cobertura */}
          <div className="flex items-center gap-1.5 bg-almox-papel px-2.5 h-8 border border-almox-linha">
            <span className="text-[10px] text-almox-aco uppercase font-bold">Meta Cobertura:</span>
            <select
              value={coverageTargetDays}
              onChange={(e) => setCoverageTargetDays(Number(e.target.value))}
              className="bg-transparent font-bold text-xs text-almox-tinta focus:outline-none"
            >
              <option value={15}>15 dias</option>
              <option value={30}>30 dias (padrão)</option>
              <option value={45}>45 dias</option>
              <option value={60}>60 dias</option>
            </select>
          </div>
        </div>

        <div className="text-[11px] text-almox-aco">
          FATOR MÍNIMO: <strong className="text-almox-tinta">{settings.replenishFactor}x</strong>
        </div>
      </div>

      {/* QUADRO DE PRATELEIRAS FÍSICAS (SHELVES BOARD COM VIGAS DE SUSTENTAÇÃO) */}
      {alertItems.length === 0 ? (
        <div className="bg-almox-papel-2 border-2 border-almox-tinta p-12 text-center max-w-lg mx-auto shadow-card">
          <div className="w-12 h-12 border-2 border-almox-status-ok bg-almox-papel text-almox-status-ok flex items-center justify-center mx-auto mb-3">
            <Icon name="check" size={24} weight="bold" />
          </div>
          <h3 className="font-display font-semibold text-lg text-almox-tinta uppercase tracking-tight">
            ESTOQUE 100% REGULARIZADO
          </h3>
          <p className="font-mono text-xs text-almox-aco mt-1">
            Nenhum material está com saldo abaixo do patamar de segurança para os filtros ativos.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* PRATELEIRA 01: ITENS ZERADOS */}
          {(selectedSeverity === 'TODOS' || selectedSeverity === 'Zerado') && shelfZerados.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b-2 border-almox-tinta pb-1.5 font-mono">
                <div className="flex items-center gap-2">
                  <span className="hazard-stripes px-2 py-0.5 text-white font-bold text-[10px] border border-almox-tinta">
                    RUPTURA
                  </span>
                  <h3 className="font-display font-bold text-base text-almox-tinta uppercase tracking-tight">
                    PRATELEIRA 01 · MATERIAIS ZERADOS ({shelfZerados.length})
                  </h3>
                </div>
                <span className="text-[10px] text-almox-aco uppercase">
                  SALDO ESGOTADO · COMPRA PRIORITÁRIA
                </span>
              </div>

              {/* Linha da prateleira física com rolagem lateral no mobile e viga de apoio */}
              <div className="relative pb-3">
                <div className="flex items-stretch gap-4 overflow-x-auto pb-4 pt-1 snap-x">
                  {shelfZerados.map((item) => (
                    <div key={item.material.id} className="w-72 sm:w-80 shrink-0 snap-start">
                      <ShelfTag
                        item={item}
                        selected={selectedIds.has(item.material.id)}
                        onSelect={() => toggleSelect(item.material.id)}
                        onClick={() => toggleSelect(item.material.id)}
                      />
                    </div>
                  ))}
                </div>
                {/* Viga Pesada de Prateleira Industrial de Almoxarifado */}
                <div className="h-3 w-full bg-almox-tinta border-t border-almox-papel relative shadow-inner">
                  <div className="absolute left-6 -top-1 w-2 h-5 bg-almox-aco border border-almox-tinta" />
                  <div className="absolute right-6 -top-1 w-2 h-5 bg-almox-aco border border-almox-tinta" />
                </div>
              </div>
            </div>
          )}

          {/* PRATELEIRA 02: ITENS CRÍTICOS */}
          {(selectedSeverity === 'TODOS' || selectedSeverity === 'Crítico') && shelfCriticos.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b-2 border-almox-tinta pb-1.5 font-mono">
                <div className="flex items-center gap-2">
                  <span className="bg-[#D13B2E] text-white px-2 py-0.5 font-bold text-[10px] border border-almox-tinta">
                    CRÍTICO
                  </span>
                  <h3 className="font-display font-bold text-base text-almox-tinta uppercase tracking-tight">
                    PRATELEIRA 02 · ESTOQUE CRÍTICO ({shelfCriticos.length})
                  </h3>
                </div>
                <span className="text-[10px] text-almox-aco uppercase">
                  SALDO ≤ 50% DO ESTOQUE MÍNIMO
                </span>
              </div>

              <div className="relative pb-3">
                <div className="flex items-stretch gap-4 overflow-x-auto pb-4 pt-1 snap-x">
                  {shelfCriticos.map((item) => (
                    <div key={item.material.id} className="w-72 sm:w-80 shrink-0 snap-start">
                      <ShelfTag
                        item={item}
                        selected={selectedIds.has(item.material.id)}
                        onSelect={() => toggleSelect(item.material.id)}
                        onClick={() => toggleSelect(item.material.id)}
                      />
                    </div>
                  ))}
                </div>
                {/* Viga de Prateleira */}
                <div className="h-3 w-full bg-almox-tinta border-t border-almox-papel relative shadow-inner">
                  <div className="absolute left-6 -top-1 w-2 h-5 bg-almox-aco border border-almox-tinta" />
                  <div className="absolute right-6 -top-1 w-2 h-5 bg-almox-aco border border-almox-tinta" />
                </div>
              </div>
            </div>
          )}

          {/* PRATELEIRA 03: ITENS BAIXOS */}
          {(selectedSeverity === 'TODOS' || selectedSeverity === 'Baixo') && shelfBaixos.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b-2 border-almox-tinta pb-1.5 font-mono">
                <div className="flex items-center gap-2">
                  <span className="bg-[#E08A00] text-almox-tinta font-bold text-[10px] px-2 py-0.5 border border-almox-tinta">
                    ATENÇÃO
                  </span>
                  <h3 className="font-display font-bold text-base text-almox-tinta uppercase tracking-tight">
                    PRATELEIRA 03 · ESTOQUE BAIXO ({shelfBaixos.length})
                  </h3>
                </div>
                <span className="text-[10px] text-almox-aco uppercase">
                  SALDO ≤ 100% DO ESTOQUE MÍNIMO
                </span>
              </div>

              <div className="relative pb-3">
                <div className="flex items-stretch gap-4 overflow-x-auto pb-4 pt-1 snap-x">
                  {shelfBaixos.map((item) => (
                    <div key={item.material.id} className="w-72 sm:w-80 shrink-0 snap-start">
                      <ShelfTag
                        item={item}
                        selected={selectedIds.has(item.material.id)}
                        onSelect={() => toggleSelect(item.material.id)}
                        onClick={() => toggleSelect(item.material.id)}
                      />
                    </div>
                  ))}
                </div>
                {/* Viga de Prateleira */}
                <div className="h-3 w-full bg-almox-tinta border-t border-almox-papel relative shadow-inner">
                  <div className="absolute left-6 -top-1 w-2 h-5 bg-almox-aco border border-almox-tinta" />
                  <div className="absolute right-6 -top-1 w-2 h-5 bg-almox-aco border border-almox-tinta" />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* BARRA FLUTUANTE DE AÇÃO EM LOTE AO SELECIONAR ETIQUETAS */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-almox-tinta text-almox-papel px-5 py-3 border-2 border-almox-tinta shadow-hard-lg flex items-center gap-4 animate-in slide-in-from-bottom-5 duration-200 font-mono text-xs">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 bg-almox-sinal text-almox-tinta font-black text-xs flex items-center justify-center border border-almox-tinta">
              {selectedIds.size}
            </span>
            <span className="font-display uppercase font-bold text-xs tracking-wider">
              {selectedIds.size === 1 ? 'Etiqueta selecionada' : 'Etiquetas selecionadas'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleGeneratePurchaseBySupplier}
              icon="tray"
            >
              SEPARAR POR FORNECEDOR
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={handleGeneratePurchase}
              icon="arrow-right"
            >
              GERAR SOLICITAÇÃO UNIFICADA
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
