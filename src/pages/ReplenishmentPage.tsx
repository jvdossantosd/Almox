import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useInventoryStore,
  useComputedMaterials,
} from '../store/useInventoryStore';
import { formatNumber, formatDate, toInputDateFormat } from '../lib/formatters';
import { calculateConsumptionMetrics, calculateSuggestedPurchaseByConsumption, groupItemsBySupplier } from '../lib/calculations';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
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
import {
  AlertCircle,
  AlertTriangle,
  XCircle,
  ShoppingCart,
  CheckCircle2,
  Filter,
  ArrowRight,
  TrendingDown,
  Clock,
  Zap,
  Layers,
} from 'lucide-react';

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
          // Maior pontuação de urgência primeiro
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
    // Salvar itens temporários na sessionStorage para carregar direto no editor de compra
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

  // Dados para Gráfico de Barras Horizontais (Top 6 mais críticos)
  const chartDataBar = useMemo(() => {
    return alertItems.slice(0, 7).map((item) => ({
      name: item.material.name.length > 18 ? item.material.name.slice(0, 18) + '...' : item.material.name,
      'Saldo Atual': item.currentStock,
      'Estoque Mínimo': item.material.minStock,
    }));
  }, [alertItems]);

  // Dados para Gráfico de Rosca de Distribuição
  const chartDataPie = [
    { name: 'OK', value: okList.length, color: '#22C55E' },
    { name: 'Baixo', value: lowList.length, color: '#F59E0B' },
    { name: 'Crítico', value: criticalList.length, color: '#EF4444' },
    { name: 'Zerado', value: zeroList.length, color: '#991B1B' },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Cabeçalho da Tela */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sige border border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 font-display">
            Painel de Reposição de Estoque
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Monitoramento de níveis críticos, cálculo de compra sugerida e geração em lote
          </p>
        </div>

        {alertItems.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              onClick={selectAll}
              className="text-xs font-semibold px-3 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 transition-colors"
            >
              {selectedIds.size === alertItems.length ? 'Desmarcar Todos' : 'Selecionar Todos'}
            </button>
          </div>
        )}
      </div>

      {/* Faixa com 3 Contadores Clicáveis que Filtram a Tela */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {/* Zerado */}
        <button
          type="button"
          onClick={() =>
            setSelectedSeverity((prev) => (prev === 'Zerado' ? 'TODOS' : 'Zerado'))
          }
          className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all text-left ${
            selectedSeverity === 'Zerado'
              ? 'border-red-900 bg-red-950/15 shadow-md ring-2 ring-red-800/30'
              : 'border-red-900/20 bg-red-950/5 hover:border-red-900/40'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-950/20 text-sige-zero flex items-center justify-center">
              <XCircle size={22} className="stroke-[2.5]" />
            </div>
            <div>
              <p className="text-xs font-bold text-red-900 uppercase tracking-wider">Zerados</p>
              <p className="text-xs text-red-700/80">Estoque nulo (0)</p>
            </div>
          </div>
          <div className="text-2xl font-black text-red-950 font-display">
            {zeroList.length}
          </div>
        </button>

        {/* Crítico */}
        <button
          type="button"
          onClick={() =>
            setSelectedSeverity((prev) => (prev === 'Crítico' ? 'TODOS' : 'Crítico'))
          }
          className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all text-left ${
            selectedSeverity === 'Crítico'
              ? 'border-sige-critical bg-red-100 shadow-md ring-2 ring-red-400/30'
              : 'border-red-200 bg-red-50/70 hover:border-red-300'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-100 text-sige-critical flex items-center justify-center">
              <AlertCircle size={22} className="stroke-[2.5]" />
            </div>
            <div>
              <p className="text-xs font-bold text-sige-critical uppercase tracking-wider">Críticos</p>
              <p className="text-xs text-red-700/80">Saldo ≤ 50% do mínimo</p>
            </div>
          </div>
          <div className="text-2xl font-black text-sige-critical font-display">
            {criticalList.length}
          </div>
        </button>

        {/* Baixo */}
        <button
          type="button"
          onClick={() =>
            setSelectedSeverity((prev) => (prev === 'Baixo' ? 'TODOS' : 'Baixo'))
          }
          className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all text-left ${
            selectedSeverity === 'Baixo'
              ? 'border-amber-500 bg-amber-100 shadow-md ring-2 ring-amber-400/30'
              : 'border-amber-200 bg-amber-50/70 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <AlertTriangle size={22} className="stroke-[2.5]" />
            </div>
            <div>
              <p className="text-xs font-bold text-amber-800 uppercase tracking-wider">Baixos</p>
              <p className="text-xs text-amber-700/80">Saldo ≤ 100% do mínimo</p>
            </div>
          </div>
          <div className="text-2xl font-black text-amber-800 font-display">
            {lowList.length}
          </div>
        </button>
      </div>

      {/* Gráficos Visuais de Reposição (Barras Horizontais Saldo x Mínimo + Rosca Distribuição) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Gráfico 1: Barras Saldo vs Mínimo */}
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl shadow-sige border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-gray-900 font-display">
                Saldo Atual vs Estoque Mínimo (Itens Mais Críticos)
              </h3>
              <p className="text-xs text-gray-500">
                Visualização direta da defasagem em relação ao patamar de segurança
              </p>
            </div>
          </div>

          <div className="h-64 w-full">
            {chartDataBar.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-gray-400">
                Nenhum item em alerta
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartDataBar} layout="vertical" margin={{ left: 20, right: 20 }}>
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={120} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Saldo Atual" fill="#EF4444" radius={[0, 4, 4, 0]} />
                  <Bar dataKey="Estoque Mínimo" fill="#3B1F6E" radius={[0, 4, 4, 0]} opacity={0.4} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Gráfico 2: Rosca de Distribuição por Status */}
        <div className="bg-white p-5 rounded-2xl shadow-sige border border-gray-100 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-gray-900 font-display">
              Distribuição Geral do Estoque
            </h3>
            <p className="text-xs text-gray-500">Proporção dos status de saúde dos materiais</p>
          </div>

          <div className="h-48 w-full my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartDataPie}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={75}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {chartDataPie.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-gray-100">
            {chartDataPie.map((d) => (
              <div key={d.name} className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                <span className="text-gray-600">{d.name}:</span>
                <span className="font-bold text-gray-900">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Barra de Filtros adicionais (Categoria, Fornecedor, Ordenação e Alvo de Cobertura) */}
      <div className="bg-white p-3.5 rounded-2xl shadow-sige border border-gray-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <Filter size={14} />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="py-1.5 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="TODAS">Todas as Categorias</option>
              {settings.categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <select
            value={selectedSupplier}
            onChange={(e) => setSelectedSupplier(e.target.value)}
            className="py-1.5 px-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="TODOS">Todos os Fornecedores</option>
            {settings.suppliers.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <Zap size={14} className="text-amber-500" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'urgency' | 'status' | 'consumption' | 'volume')}
              className="py-1.5 px-3 bg-purple-50 border border-purple-200 rounded-xl text-xs font-semibold text-purple-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="urgency">Ordenar: Mais Urgentes (Cobertura)</option>
              <option value="status">Ordenar: Status Crítico Primeiro</option>
              <option value="consumption">Ordenar: Maior Consumo Diário</option>
              <option value="volume">Ordenar: Maior Volume de Compra</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <Clock size={14} className="text-purple-600" />
            <span className="text-[11px] font-medium text-gray-600">Meta cobertura:</span>
            <select
              value={coverageTargetDays}
              onChange={(e) => setCoverageTargetDays(Number(e.target.value))}
              className="py-1.5 px-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value={15}>15 dias</option>
              <option value={30}>30 dias (padrão)</option>
              <option value={45}>45 dias</option>
              <option value={60}>60 dias</option>
            </select>
          </div>
        </div>

        <div className="text-xs text-gray-500 flex items-center gap-2">
          <span>Fator de reposição: <strong className="text-gray-800">{settings.replenishFactor}x mín.</strong></span>
        </div>
      </div>

      {/* Grade de Cards Visuais (3 a 4 por linha no desktop) */}
      {alertItems.length === 0 ? (
        <div className="bg-white p-12 rounded-3xl shadow-sige border border-gray-100 text-center max-w-xl mx-auto">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 size={36} />
          </div>
          <h3 className="text-lg font-bold text-gray-900 font-display">
            Tudo em dia com o estoque!
          </h3>
          <p className="text-sm text-gray-500 mt-1 max-w-sm mx-auto">
            Nenhum material está com saldo abaixo do estoque mínimo para os filtros selecionados.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {alertItems.map((item) => {
            const mat = item.material;
            const isSelected = selectedIds.has(mat.id);
            const deficit = Math.max(0, mat.minStock - item.currentStock);
            const percentage = mat.minStock > 0 ? Math.min(100, Math.round((item.currentStock / mat.minStock) * 100)) : 100;

            const isZero = item.status === 'Zerado';
            const isCritical = item.status === 'Crítico';
            const coverage = item.consumption.daysOfCoverage;
            const daily = item.consumption.dailyConsumption;

            return (
              <div
                key={mat.id}
                onClick={() => toggleSelect(mat.id)}
                className={`bg-white rounded-2xl p-4 border-2 shadow-sige transition-all cursor-pointer relative flex flex-col justify-between hover:shadow-md ${
                  isSelected
                    ? 'border-sige-purple ring-2 ring-purple-500/20'
                    : isZero
                    ? 'border-red-900/30 bg-red-950/2'
                    : isCritical
                    ? 'border-red-300'
                    : 'border-amber-200'
                }`}
              >
                {/* Topo do Card: Checkbox + Código e Categoria */}
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}} // tratado pelo clique do card
                        className="w-4 h-4 rounded text-sige-purple focus:ring-purple-500 border-gray-300 pointer-events-none"
                      />
                      <span className="font-mono text-xs font-semibold text-gray-500">
                        {mat.code}
                      </span>
                    </div>

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                        isZero
                          ? 'bg-red-950/10 text-red-900 border border-red-900/20'
                          : isCritical
                          ? 'bg-red-100 text-red-700 border border-red-200'
                          : 'bg-amber-100 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  {/* Nome do Material */}
                  <h4 className="font-bold text-gray-900 text-sm leading-snug line-clamp-2 min-h-[2.5rem]">
                    {mat.name}
                  </h4>
                  <p className="text-[11px] text-gray-400 mt-0.5 flex items-center justify-between">
                    <span>{mat.category}</span>
                    <span className="text-gray-500 font-medium">{mat.defaultSupplier}</span>
                  </p>

                  {/* Badge de Cobertura Inteligente */}
                  <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                    {coverage === 0 ? (
                      <Badge variant="danger" size="sm" dot>Esgotado (0 dias)</Badge>
                    ) : coverage <= 7 ? (
                      <Badge variant="danger" size="sm" dot>{coverage} dias de cobertura</Badge>
                    ) : coverage <= 15 ? (
                      <Badge variant="warning" size="sm" dot>{coverage} dias de cobertura</Badge>
                    ) : coverage === Infinity ? (
                      <Badge variant="neutral" size="sm">Sem saídas recentes</Badge>
                    ) : (
                      <Badge variant="info" size="sm">{coverage} dias de cobertura</Badge>
                    )}

                    {daily > 0 && (
                      <span className="text-[10px] text-gray-500 font-medium flex items-center gap-1">
                        <TrendingDown size={11} className="text-gray-400" />
                        {formatNumber(daily)} {mat.unit}/dia
                      </span>
                    )}
                  </div>

                  {/* Destaque Saldo / Mínimo */}
                  <div className="my-3 p-2.5 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block">
                        Saldo / Mínimo
                      </span>
                      <div className="flex items-baseline gap-1">
                        <span
                          className={`text-lg font-black ${
                            isZero
                              ? 'text-red-950'
                              : isCritical
                              ? 'text-red-600'
                              : 'text-amber-600'
                          }`}
                        >
                          {formatNumber(item.currentStock)}
                        </span>
                        <span className="text-xs text-gray-400 font-semibold">
                          / {formatNumber(mat.minStock)} {mat.unit}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] uppercase font-semibold text-gray-400 block">
                        Faltam p/ mín.
                      </span>
                      <span className="text-xs font-bold text-red-700">
                        {formatNumber(deficit)} {mat.unit}
                      </span>
                    </div>
                  </div>

                  {/* Mini Barra de Progresso */}
                  <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden mb-3">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isZero ? 'bg-red-950 w-0' : isCritical ? 'bg-red-500' : 'bg-amber-500'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(isZero ? 0 : 5, percentage))}%` }}
                    />
                  </div>
                </div>

                {/* Rodapé do Card: Quantidade Sugerida Inteligente */}
                <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] text-gray-400 block font-medium">Compra sugerida ({coverageTargetDays}d):</span>
                    <span className="font-bold text-purple-900 text-sm">
                      {formatNumber(item.smartPurchaseQty)} {mat.unit}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-gray-400 block">Última entrada:</span>
                    <span className="text-[11px] font-medium text-gray-600">
                      {formatDate(item.lastMovementDate)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* BARRA FLUTUANTE DE AÇÃO EM LOTE AO SELECIONAR ITENS */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-sige-purple-dark text-white px-6 py-3.5 rounded-2xl shadow-2xl border border-purple-500/40 flex items-center gap-4 animate-in slide-in-from-bottom-5 duration-200 print:hidden">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-purple-500 text-white font-bold text-xs flex items-center justify-center">
              {selectedIds.size}
            </span>
            <span className="text-xs sm:text-sm font-semibold">
              {selectedIds.size === 1 ? 'material selecionado' : 'materiais selecionados'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="md"
              onClick={handleGeneratePurchaseBySupplier}
              icon={Layers}
              className="bg-purple-900/40 text-purple-200 border-purple-400/50 hover:bg-purple-800/60 hover:text-white"
            >
              <span>Separar por Fornecedor</span>
            </Button>

            <Button
              variant="success"
              size="md"
              onClick={handleGeneratePurchase}
              icon={ShoppingCart}
            >
              <span>Gerar SC Unificada</span>
              <ArrowRight size={14} className="ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
