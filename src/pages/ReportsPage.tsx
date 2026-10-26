import React, { useState, useMemo } from 'react';
import { useInventoryStore, useComputedMaterials } from '../store/useInventoryStore';
import { StockStatus } from '../types';
import {
  calculateAbcCurve,
  findStaleMaterials,
  roundPrecision,
} from '../lib/calculations';
import {
  formatNumber,
  formatCurrency,
  formatDate,
  toInputDateFormat,
} from '../lib/formatters';
import {
  exportStockToExcel,
  exportAbcToExcel,
  exportStaleToExcel,
  exportPeriodMovementsToExcel,
} from '../lib/excel';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { StatusBadge } from '../components/common/StatusBadge';
import {
  ResponsiveContainer,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  Line,
  ComposedChart,
} from 'recharts';
import {
  TrendingUp,
  FileSpreadsheet,
  Printer,
  DollarSign,
  History,
  Calendar,
  Filter,
  Layers,
  Clock,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react';

type ReportTab = 'valorizacao' | 'abc' | 'parados' | 'movimentacoes';

export const ReportsPage: React.FC = () => {
  const materials = useInventoryStore((state) => state.materials);
  const movements = useInventoryStore((state) => state.movements);
  const computedMaterials = useComputedMaterials();

  const [activeTab, setActiveTab] = useState<ReportTab>('valorizacao');

  // Filtros Posição Valorizada
  const [valuationCategory, setValuationCategory] = useState<string>('TODAS');
  const [valuationStatus, setValuationStatus] = useState<'TODOS' | StockStatus>('TODOS');

  // Filtro Itens Parados
  const [staleThresholdDays, setStaleThresholdDays] = useState<number>(60);

  // Filtro Movimentações por Período
  const todayStr = toInputDateFormat(new Date());
  const thirtyDaysAgoStr = toInputDateFormat(new Date(Date.now() - 30 * 86400000));
  const [periodStart, setPeriodStart] = useState<string>(thirtyDaysAgoStr);
  const [periodEnd, setPeriodEnd] = useState<string>(todayStr);
  const [periodType, setPeriodType] = useState<'ALL' | 'IN' | 'OUT'>('ALL');

  const materialsMap = useMemo(() => {
    return new Map(materials.map((m) => [m.id, m]));
  }, [materials]);

  // Categorias disponíveis
  const categories = useMemo(() => {
    const set = new Set(materials.map((m) => m.category));
    return ['TODAS', ...Array.from(set).sort()];
  }, [materials]);

  // 1. Dados Posição Valorizada
  const valuationFiltered = useMemo(() => {
    return computedMaterials.filter((item) => {
      const matchCat =
        valuationCategory === 'TODAS' || item.material.category === valuationCategory;
      const matchStatus =
        valuationStatus === 'TODOS' || item.status === valuationStatus;
      return matchCat && matchStatus;
    });
  }, [computedMaterials, valuationCategory, valuationStatus]);

  const valuationStats = useMemo(() => {
    const totalItems = valuationFiltered.length;
    const totalPhysicalStock = valuationFiltered.reduce((sum, item) => sum + item.currentStock, 0);
    const totalVal = valuationFiltered.reduce((sum, item) => sum + item.totalValue, 0);
    const avgCost = totalItems > 0 ? totalVal / totalItems : 0;

    return {
      totalItems,
      totalPhysicalStock: roundPrecision(totalPhysicalStock, 2),
      totalValue: roundPrecision(totalVal, 2),
      avgCost: roundPrecision(avgCost, 2),
    };
  }, [valuationFiltered]);

  // 2. Dados Curva ABC
  const abcData = useMemo(() => {
    return calculateAbcCurve(computedMaterials);
  }, [computedMaterials]);

  const abcStats = useMemo(() => {
    const classA = abcData.filter((i) => i.abcClass === 'A');
    const classB = abcData.filter((i) => i.abcClass === 'B');
    const classC = abcData.filter((i) => i.abcClass === 'C');

    const valA = classA.reduce((sum, i) => sum + i.totalValue, 0);
    const valB = classB.reduce((sum, i) => sum + i.totalValue, 0);
    const valC = classC.reduce((sum, i) => sum + i.totalValue, 0);
    const total = valA + valB + valC;

    return {
      classA: { count: classA.length, val: valA, pct: total > 0 ? (valA / total) * 100 : 0 },
      classB: { count: classB.length, val: valB, pct: total > 0 ? (valB / total) * 100 : 0 },
      classC: { count: classC.length, val: valC, pct: total > 0 ? (valC / total) * 100 : 0 },
      total,
    };
  }, [abcData]);

  const abcChartData = useMemo(() => {
    return abcData.slice(0, 15).map((item) => ({
      name: item.material.code,
      fullName: item.material.name,
      'Valor (R$)': item.totalValue,
      '% Acumulada': item.cumulativePercentage,
    }));
  }, [abcData]);

  // 3. Dados Itens Parados
  const staleData = useMemo(() => {
    return findStaleMaterials(materials, movements, staleThresholdDays);
  }, [materials, movements, staleThresholdDays]);

  const totalImmobilizedStale = useMemo(() => {
    return staleData.reduce((sum, item) => sum + item.immobilizedValue, 0);
  }, [staleData]);

  // 4. Dados Movimentações por Período
  const periodFilteredMovements = useMemo(() => {
    const startMs = periodStart ? new Date(`${periodStart}T00:00:00`).getTime() : 0;
    const endMs = periodEnd ? new Date(`${periodEnd}T23:59:59`).getTime() : Infinity;

    return movements.filter((mov) => {
      const movTime = new Date(mov.date).getTime();
      if (movTime < startMs || movTime > endMs) return false;
      if (periodType !== 'ALL' && mov.type !== periodType) return false;
      return true;
    });
  }, [movements, periodStart, periodEnd, periodType]);

  const periodStats = useMemo(() => {
    let totalInQty = 0;
    let totalInValue = 0;
    let totalOutQty = 0;
    let totalOutValue = 0;

    periodFilteredMovements.forEach((mov) => {
      const mat = materialsMap.get(mov.materialId);
      const cost = mat?.unitCost || 0;
      const subtotal = mov.quantity * cost;

      if (mov.type === 'IN') {
        totalInQty += mov.quantity;
        totalInValue += subtotal;
      } else {
        totalOutQty += mov.quantity;
        totalOutValue += subtotal;
      }
    });

    return {
      totalInQty: roundPrecision(totalInQty, 2),
      totalInValue: roundPrecision(totalInValue, 2),
      totalOutQty: roundPrecision(totalOutQty, 2),
      totalOutValue: roundPrecision(totalOutValue, 2),
      netQuantity: roundPrecision(totalInQty - totalOutQty, 2),
      netValue: roundPrecision(totalInValue - totalOutValue, 2),
    };
  }, [periodFilteredMovements, materialsMap]);

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      {/* Cabeçalho da Página com Abas */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sige border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-purple-100 text-purple-700 rounded-xl">
              <TrendingUp size={22} />
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900 font-display">
              Relatórios e Inteligência de Estoque
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Valorização patrimonial, classificação Curva ABC, diagnóstico de itens sem giro e movimentações
          </p>
        </div>

        {/* 4 Abas de Relatório */}
        <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-2xl shrink-0 self-start md:self-center overflow-x-auto print:hidden">
          <button
            onClick={() => setActiveTab('valorizacao')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
              activeTab === 'valorizacao'
                ? 'bg-white text-purple-800 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <DollarSign size={15} />
            <span>Posição em R$</span>
          </button>

          <button
            onClick={() => setActiveTab('abc')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
              activeTab === 'abc'
                ? 'bg-white text-purple-800 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Layers size={15} />
            <span>Curva ABC</span>
          </button>

          <button
            onClick={() => setActiveTab('parados')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
              activeTab === 'parados'
                ? 'bg-white text-purple-800 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Clock size={15} />
            <span>Itens Parados</span>
          </button>

          <button
            onClick={() => setActiveTab('movimentacoes')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
              activeTab === 'movimentacoes'
                ? 'bg-white text-purple-800 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <History size={15} />
            <span>Movimentação</span>
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* ABA 1: POSIÇÃO VALORIZADA EM R$ */}
      {/* ============================================================== */}
      {activeTab === 'valorizacao' && (
        <div className="space-y-4">
          {/* Cards de Métricas */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sige">
              <span className="text-xs text-gray-400 font-semibold uppercase block">Valor Total Estoque</span>
              <span className="text-xl sm:text-2xl font-black text-emerald-700 font-display tabular-nums mt-1 block">
                {formatCurrency(valuationStats.totalValue)}
              </span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sige">
              <span className="text-xs text-gray-400 font-semibold uppercase block">Saldo Físico Total</span>
              <span className="text-xl sm:text-2xl font-black text-purple-950 font-display tabular-nums mt-1 block">
                {formatNumber(valuationStats.totalPhysicalStock)} un
              </span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sige">
              <span className="text-xs text-gray-400 font-semibold uppercase block">Materiais Listados</span>
              <span className="text-xl sm:text-2xl font-black text-gray-900 font-display tabular-nums mt-1 block">
                {valuationStats.totalItems}
              </span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sige">
              <span className="text-xs text-gray-400 font-semibold uppercase block">Média por Item</span>
              <span className="text-xl sm:text-2xl font-black text-blue-700 font-display tabular-nums mt-1 block">
                {formatCurrency(valuationStats.avgCost)}
              </span>
            </div>
          </div>

          {/* Filtros e Ações da Posição */}
          <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sige flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs text-gray-500">
                <Filter size={14} />
                <select
                  value={valuationCategory}
                  onChange={(e) => setValuationCategory(e.target.value)}
                  className="py-1.5 px-3 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold focus:outline-none"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <select
                value={valuationStatus}
                onChange={(e) => setValuationStatus(e.target.value as 'TODOS' | StockStatus)}
                className="py-1.5 px-3 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold focus:outline-none"
              >
                <option value="TODOS">Todos os Status</option>
                <option value="OK">OK</option>
                <option value="Baixo">Baixo</option>
                <option value="Crítico">Crítico</option>
                <option value="Zerado">Zerado</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => exportStockToExcel(valuationFiltered, 'posicao_estoque_valorizada.xlsx')}
                icon={FileSpreadsheet}
              >
                Exportar Excel
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => window.print()}
                icon={Printer}
              >
                Imprimir Relatório
              </Button>
            </div>
          </div>

          {/* Tabela de Posição Valorizada */}
          <div className="bg-white rounded-2xl shadow-sige border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-gray-50/90 border-b border-gray-200 text-gray-600 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Código</th>
                    <th className="py-3 px-4">Material</th>
                    <th className="py-3 px-4">Categoria</th>
                    <th className="py-3 px-4 text-right">Saldo Físico</th>
                    <th className="py-3 px-4 text-right">Custo Unitário</th>
                    <th className="py-3 px-4 text-right">Valor Total (R$)</th>
                    <th className="py-3 px-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {valuationFiltered.map((item) => (
                    <tr key={item.material.id} className="hover:bg-purple-50/20 transition-colors">
                      <td className="py-2.5 px-4 font-mono font-bold text-gray-700">
                        {item.material.code}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-gray-900">
                        {item.material.name}
                      </td>
                      <td className="py-2.5 px-4 text-gray-500">
                        {item.material.category}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-gray-800">
                        {formatNumber(item.currentStock)} {item.material.unit}
                      </td>
                      <td className="py-2.5 px-4 text-right text-gray-600 font-medium">
                        {formatCurrency(item.material.unitCost)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-emerald-800">
                        {formatCurrency(item.totalValue)}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <StatusBadge status={item.status} size="sm" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ABA 2: CURVA ABC */}
      {/* ============================================================== */}
      {activeTab === 'abc' && (
        <div className="space-y-4">
          {/* Cards de Resumo ABC */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-2xl border-2 border-purple-300 shadow-sige">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-purple-900 uppercase">Classe A (80% do Valor)</span>
                <Badge variant="purple" size="sm">Controle Rigoroso</Badge>
              </div>
              <p className="text-2xl font-black text-purple-950 font-display mt-2">
                {formatCurrency(abcStats.classA.val)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {abcStats.classA.count} materiais ({roundPrecision(abcStats.classA.pct, 1)}% do valor)
              </p>
            </div>

            <div className="bg-white p-4 rounded-2xl border-2 border-amber-300 shadow-sige">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-800 uppercase">Classe B (15% do Valor)</span>
                <Badge variant="warning" size="sm">Controle Moderado</Badge>
              </div>
              <p className="text-2xl font-black text-amber-900 font-display mt-2">
                {formatCurrency(abcStats.classB.val)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {abcStats.classB.count} materiais ({roundPrecision(abcStats.classB.pct, 1)}% do valor)
              </p>
            </div>

            <div className="bg-white p-4 rounded-2xl border-2 border-blue-200 shadow-sige">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-800 uppercase">Classe C (5% do Valor)</span>
                <Badge variant="neutral" size="sm">Controle Simplificado</Badge>
              </div>
              <p className="text-2xl font-black text-blue-950 font-display mt-2">
                {formatCurrency(abcStats.classC.val)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {abcStats.classC.count} materiais ({roundPrecision(abcStats.classC.pct, 1)}% do valor)
              </p>
            </div>
          </div>

          {/* Gráfico Combinado Pareto ABC */}
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sige">
            <h3 className="text-sm font-bold text-gray-900 font-display mb-1">
              Gráfico de Pareto da Curva ABC (Top 15 Materiais Mais Relevantes)
            </h3>
            <p className="text-xs text-gray-500 mb-4">
              Barras indicam o valor absoluto em R$ e a linha vermelha demonstra o percentual acumulado.
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={abcChartData} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="right" orientation="right" unit="%" tick={{ fontSize: 11 }} domain={[0, 100]} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar yAxisId="left" dataKey="Valor (R$)" fill="#5B21B6" radius={[4, 4, 0, 0]} />
                  <Line yAxisId="right" type="monotone" dataKey="% Acumulada" stroke="#EF4444" strokeWidth={2.5} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Ações e Tabela ABC */}
          <div className="bg-white p-3 rounded-xl border border-gray-100 shadow-sige flex items-center justify-between print:hidden">
            <span className="text-xs font-semibold text-gray-600">
              Total de itens analisados: <strong>{abcData.length}</strong>
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => exportAbcToExcel(abcData)}
                icon={FileSpreadsheet}
              >
                Exportar Excel
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => window.print()}
                icon={Printer}
              >
                Imprimir A4
              </Button>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sige border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-3 text-center">Classe</th>
                    <th className="py-3 px-4">Código</th>
                    <th className="py-3 px-4">Material</th>
                    <th className="py-3 px-4 text-right">Saldo</th>
                    <th className="py-3 px-4 text-right">Valor em Estoque</th>
                    <th className="py-3 px-4 text-right">% do Total</th>
                    <th className="py-3 px-4 text-right">% Acumulada</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {abcData.map((item) => (
                    <tr key={item.material.id} className="hover:bg-purple-50/20 transition-colors">
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full font-black text-xs ${
                            item.abcClass === 'A'
                              ? 'bg-purple-100 text-purple-900 border border-purple-200'
                              : item.abcClass === 'B'
                              ? 'bg-amber-100 text-amber-900 border border-amber-200'
                              : 'bg-blue-100 text-blue-900 border border-blue-200'
                          }`}
                        >
                          {item.abcClass}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-mono font-bold text-gray-700">
                        {item.material.code}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-gray-900">
                        {item.material.name}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-gray-800">
                        {formatNumber(item.currentStock)} {item.material.unit}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-emerald-800">
                        {formatCurrency(item.totalValue)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-gray-600 font-medium">
                        {item.itemPercentage}%
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-purple-900">
                        {item.cumulativePercentage}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ABA 3: ITENS PARADOS (SEM SAÍDA HÁ X DIAS) */}
      {/* ============================================================== */}
      {activeTab === 'parados' && (
        <div className="space-y-4">
          {/* Cards de Resumo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-red-200 shadow-sige bg-red-50/30">
              <span className="text-xs font-bold text-red-900 uppercase tracking-wider block">
                Capital Imobilizado sem Giro ({staleThresholdDays}+ dias)
              </span>
              <p className="text-2xl sm:text-3xl font-black text-red-700 font-display mt-2">
                {formatCurrency(totalImmobilizedStale)}
              </p>
              <p className="text-xs text-red-700/80 mt-1">
                Dinheiro parado na prateleira sem consumo recente.
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sige">
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block">
                Total de Itens Estagnados
              </span>
              <p className="text-2xl sm:text-3xl font-black text-gray-900 font-display mt-2">
                {staleData.length} materiais
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Materiais ativos que possuem saldo mas não registraram saída no período.
              </p>
            </div>
          </div>

          {/* Filtro do Período de Corte e Exportação */}
          <div className="bg-white p-3.5 rounded-xl border border-gray-100 shadow-sige flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex items-center gap-2 text-xs font-medium text-gray-700">
              <Clock size={16} className="text-purple-600" />
              <span>Sem saída há mais de:</span>
              <select
                value={staleThresholdDays}
                onChange={(e) => setStaleThresholdDays(Number(e.target.value))}
                className="py-1.5 px-3 bg-purple-50 border border-purple-200 rounded-lg text-xs font-bold text-purple-900 focus:outline-none"
              >
                <option value={30}>30 dias (1 mês)</option>
                <option value={60}>60 dias (2 meses)</option>
                <option value={90}>90 dias (3 meses)</option>
                <option value={120}>120 dias (4 meses)</option>
                <option value={180}>180 dias (6 meses)</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => exportStaleToExcel(staleData, staleThresholdDays)}
                icon={FileSpreadsheet}
              >
                Exportar Excel
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => window.print()}
                icon={Printer}
              >
                Imprimir
              </Button>
            </div>
          </div>

          {/* Tabela de Itens Parados */}
          <div className="bg-white rounded-2xl shadow-sige border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Código</th>
                    <th className="py-3 px-4">Material</th>
                    <th className="py-3 px-4">Categoria</th>
                    <th className="py-3 px-4 text-right">Saldo Parado</th>
                    <th className="py-3 px-4 text-right">Custo Unitário</th>
                    <th className="py-3 px-4 text-right">Capital Imobilizado</th>
                    <th className="py-3 px-4 text-center">Última Saída</th>
                    <th className="py-3 px-4 text-center">Dias sem Giro</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {staleData.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-gray-400">
                        Excelente! Não há materiais parados há mais de {staleThresholdDays} dias.
                      </td>
                    </tr>
                  ) : (
                    staleData.map((item) => (
                      <tr key={item.material.id} className="hover:bg-red-50/20 transition-colors">
                        <td className="py-2.5 px-4 font-mono font-bold text-gray-700">
                          {item.material.code}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-gray-900">
                          {item.material.name}
                        </td>
                        <td className="py-2.5 px-4 text-gray-500">
                          {item.material.category}
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold text-gray-800">
                          {formatNumber(item.currentStock)} {item.material.unit}
                        </td>
                        <td className="py-2.5 px-4 text-right text-gray-600">
                          {formatCurrency(item.material.unitCost)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold text-red-700">
                          {formatCurrency(item.immobilizedValue)}
                        </td>
                        <td className="py-2.5 px-4 text-center text-gray-500">
                          {item.lastExitDate ? formatDate(item.lastExitDate) : 'Nunca teve saída'}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <Badge variant="danger" size="sm">
                            {item.daysWithoutExit >= 999 ? 'Sem saída' : `${item.daysWithoutExit} dias`}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ABA 4: MOVIMENTAÇÃO POR PERÍODO */}
      {/* ============================================================== */}
      {activeTab === 'movimentacoes' && (
        <div className="space-y-4">
          {/* Filtros de Intervalo de Datas */}
          <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sige flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs">
                <Calendar size={15} className="text-purple-600" />
                <span className="font-semibold text-gray-700">De:</span>
                <input
                  type="date"
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                  className="py-1.5 px-2.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-gray-700">Até:</span>
                <input
                  type="date"
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                  className="py-1.5 px-2.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold focus:outline-none"
                />
              </div>

              <select
                value={periodType}
                onChange={(e) => setPeriodType(e.target.value as 'ALL' | 'IN' | 'OUT')}
                className="py-1.5 px-3 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold focus:outline-none"
              >
                <option value="ALL">Todas as Movimentações</option>
                <option value="IN">Apenas Entradas</option>
                <option value="OUT">Apenas Saídas</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => exportPeriodMovementsToExcel(periodFilteredMovements, materialsMap)}
                icon={FileSpreadsheet}
              >
                Exportar Excel
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => window.print()}
                icon={Printer}
              >
                Imprimir
              </Button>
            </div>
          </div>

          {/* Cards de Métricas do Período */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="bg-white p-4 rounded-xl border border-emerald-200 bg-emerald-50/20 shadow-sm">
              <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold uppercase">
                <ArrowDownLeft size={16} /> Entradas no Período
              </div>
              <p className="text-xl font-black text-emerald-700 font-display mt-2">
                {formatCurrency(periodStats.totalInValue)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Volume: <strong>{formatNumber(periodStats.totalInQty)}</strong> un/kg
              </p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-amber-200 bg-amber-50/20 shadow-sm">
              <div className="flex items-center gap-2 text-amber-800 text-xs font-bold uppercase">
                <ArrowUpRight size={16} /> Saídas no Período
              </div>
              <p className="text-xl font-black text-amber-700 font-display mt-2">
                {formatCurrency(periodStats.totalOutValue)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Volume: <strong>{formatNumber(periodStats.totalOutQty)}</strong> un/kg
              </p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-purple-200 bg-purple-50/20 shadow-sm col-span-2 sm:col-span-1">
              <div className="flex items-center gap-2 text-purple-900 text-xs font-bold uppercase">
                <DollarSign size={16} /> Saldo Líquido do Período
              </div>
              <p className={`text-xl font-black font-display mt-2 ${periodStats.netValue >= 0 ? 'text-purple-900' : 'text-red-700'}`}>
                {formatCurrency(periodStats.netValue)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Variação: <strong>{formatNumber(periodStats.netQuantity)}</strong>
              </p>
            </div>
          </div>

          {/* Tabela de Movimentações */}
          <div className="bg-white rounded-2xl shadow-sige border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Data</th>
                    <th className="py-3 px-3 text-center">Tipo</th>
                    <th className="py-3 px-4">Documento</th>
                    <th className="py-3 px-4">Material</th>
                    <th className="py-3 px-4 text-right">Quantidade</th>
                    <th className="py-3 px-4">Contraparte</th>
                    <th className="py-3 px-4">Responsável</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {periodFilteredMovements.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-gray-400">
                        Nenhuma movimentação registrada no intervalo selecionado.
                      </td>
                    </tr>
                  ) : (
                    periodFilteredMovements.map((mov) => {
                      const mat = materialsMap.get(mov.materialId);
                      const isEntry = mov.type === 'IN';

                      return (
                        <tr key={mov.id} className="hover:bg-purple-50/20 transition-colors">
                          <td className="py-2.5 px-4 text-gray-600 whitespace-nowrap">
                            {formatDate(mov.date)}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                                isEntry
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {isEntry ? <ArrowDownLeft size={12} /> : <ArrowUpRight size={12} />}
                              {isEntry ? 'Entrada' : 'Saída'}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-mono font-bold text-gray-700">
                            {mov.document}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="font-semibold text-gray-900 block">{mat?.name || 'Material'}</span>
                            <span className="font-mono text-[10px] text-gray-400">{mat?.code}</span>
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold tabular-nums">
                            <span className={isEntry ? 'text-emerald-700' : 'text-amber-700'}>
                              {isEntry ? '+' : '-'}{formatNumber(mov.quantity)} {mat?.unit}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-gray-600">
                            {mov.counterparty}
                          </td>
                          <td className="py-2.5 px-4 text-gray-500">
                            {mov.responsible}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
