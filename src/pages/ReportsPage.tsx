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
import { PageHeader } from '../components/layout/PageHeader';
import { Tabs } from '../components/ui/Tabs';
import { Icon } from '../components/common/Icon';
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
    const endMs = periodEnd ? new Date(`${periodEnd}T23:59:59.999`).getTime() : Infinity;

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

  const reportTabs = [
    { id: 'valorizacao', label: 'Posição em R$', icon: 'table' as const },
    { id: 'abc', label: 'Curva ABC (Pareto)', icon: 'tray' as const },
    { id: 'parados', label: 'Itens Parados', icon: 'clock' as const },
    { id: 'movimentacoes', label: 'Movimentação no Período', icon: 'calendar' as const },
  ];

  return (
    <div className="space-y-6">
      {/* Cabeçalho Oficial */}
      <PageHeader
        title="RELATÓRIOS E INTELIGÊNCIA"
        subtitle="VALORIZAÇÃO PATRIMONIAL, CURVA ABC, CAPITAL IMOBILIZADO E FLUXO HISTÓRICO"
        stamp="ANALÍTICO"
      />

      {/* 4 Abas Industriais */}
      <div className="print:hidden">
        <Tabs
          tabs={reportTabs}
          activeTab={activeTab}
          onChange={(id) => setActiveTab(id as ReportTab)}
        />
      </div>

      {/* ============================================================== */}
      {/* ABA 1: POSIÇÃO VALORIZADA EM R$ */}
      {/* ============================================================== */}
      {activeTab === 'valorizacao' && (
        <div className="space-y-4">
          {/* Cards de Métricas */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
            <div className="bg-almox-papel-2 p-4 border border-almox-tinta">
              <span className="text-[10px] text-almox-aco font-bold uppercase block tracking-wider">
                VALOR TOTAL DO ESTOQUE
              </span>
              <span className="text-xl sm:text-2xl font-black text-almox-status-ok tabular-nums mt-1 block">
                {formatCurrency(valuationStats.totalValue)}
              </span>
            </div>

            <div className="bg-almox-papel-2 p-4 border border-almox-linha">
              <span className="text-[10px] text-almox-aco font-bold uppercase block tracking-wider">
                SALDO FÍSICO TOTAL
              </span>
              <span className="text-xl sm:text-2xl font-black text-almox-tinta tabular-nums mt-1 block">
                {formatNumber(valuationStats.totalPhysicalStock)} un
              </span>
            </div>

            <div className="bg-almox-papel-2 p-4 border border-almox-linha">
              <span className="text-[10px] text-almox-aco font-bold uppercase block tracking-wider">
                MATERIAIS LISTADOS
              </span>
              <span className="text-xl sm:text-2xl font-black text-almox-tinta tabular-nums mt-1 block">
                {valuationStats.totalItems}
              </span>
            </div>

            <div className="bg-almox-papel-2 p-4 border border-almox-linha">
              <span className="text-[10px] text-almox-aco font-bold uppercase block tracking-wider">
                CUSTO MÉDIO POR ITEM
              </span>
              <span className="text-xl sm:text-2xl font-black text-almox-saida tabular-nums mt-1 block">
                {formatCurrency(valuationStats.avgCost)}
              </span>
            </div>
          </div>

          {/* Filtros e Ações da Posição */}
          <div className="bg-almox-papel-2 p-3 border border-almox-tinta flex flex-wrap items-center justify-between gap-3 print:hidden font-mono text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={valuationCategory}
                onChange={(e) => setValuationCategory(e.target.value)}
                className="h-8 px-2.5 bg-almox-papel border border-almox-linha text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              <select
                value={valuationStatus}
                onChange={(e) => setValuationStatus(e.target.value as 'TODOS' | StockStatus)}
                className="h-8 px-2.5 bg-almox-papel border border-almox-linha text-xs uppercase font-bold text-almox-tinta focus:border-almox-tinta focus:outline-none"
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
                icon="excel"
              >
                EXPORTAR EXCEL
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => window.print()}
                icon="print"
              >
                IMPRIMIR RELATÓRIO
              </Button>
            </div>
          </div>

          {/* Tabela de Posição Valorizada */}
          <div className="bg-almox-papel-2 border border-almox-tinta overflow-hidden shadow-card">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse font-mono">
                <thead className="bg-almox-papel border-b-2 border-almox-tinta text-almox-tinta font-bold uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">CÓDIGO</th>
                    <th className="py-2.5 px-4 font-sans font-semibold">MATERIAL</th>
                    <th className="py-2.5 px-3">CATEGORIA</th>
                    <th className="py-2.5 px-4 text-right">SALDO FÍSICO</th>
                    <th className="py-2.5 px-4 text-right">CUSTO UNITÁRIO</th>
                    <th className="py-2.5 px-4 text-right">VALOR TOTAL (R$)</th>
                    <th className="py-2.5 px-3 text-center">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-almox-linha">
                  {valuationFiltered.map((item) => (
                    <tr key={item.material.id} className="hover:bg-almox-papel transition-colors">
                      <td className="py-2 px-3 font-bold text-almox-tinta">
                        {item.material.code}
                      </td>
                      <td className="py-2 px-4 font-sans font-semibold text-almox-tinta">
                        {item.material.name}
                      </td>
                      <td className="py-2 px-3 text-almox-aco uppercase text-[10px]">
                        {item.material.category}
                      </td>
                      <td className="py-2 px-4 text-right font-bold text-almox-tinta tabular-nums">
                        {formatNumber(item.currentStock)} {item.material.unit}
                      </td>
                      <td className="py-2 px-4 text-right text-almox-aco tabular-nums">
                        {formatCurrency(item.material.unitCost)}
                      </td>
                      <td className="py-2 px-4 text-right font-bold text-almox-status-ok tabular-nums">
                        {formatCurrency(item.totalValue)}
                      </td>
                      <td className="py-2 px-3 text-center">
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono">
            <div className="bg-almox-papel-2 p-4 border-2 border-almox-tinta shadow-card">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-almox-tinta uppercase tracking-wider">CLASSE A (80% DO VALOR)</span>
                <Badge variant="sinal" size="xs">PRIORIDADE 1</Badge>
              </div>
              <p className="text-2xl font-black text-almox-tinta mt-2 tabular-nums">
                {formatCurrency(abcStats.classA.val)}
              </p>
              <p className="text-[11px] text-almox-aco mt-1">
                {abcStats.classA.count} materiais ({roundPrecision(abcStats.classA.pct, 1)}% do capital)
              </p>
            </div>

            <div className="bg-almox-papel-2 p-4 border border-almox-linha">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-almox-status-baixo uppercase tracking-wider">CLASSE B (15% DO VALOR)</span>
                <Badge variant="warning" size="xs">PRIORIDADE 2</Badge>
              </div>
              <p className="text-2xl font-black text-almox-status-baixo mt-2 tabular-nums">
                {formatCurrency(abcStats.classB.val)}
              </p>
              <p className="text-[11px] text-almox-aco mt-1">
                {abcStats.classB.count} materiais ({roundPrecision(abcStats.classB.pct, 1)}% do capital)
              </p>
            </div>

            <div className="bg-almox-papel-2 p-4 border border-almox-linha">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-almox-saida uppercase tracking-wider">CLASSE C (5% DO VALOR)</span>
                <Badge variant="neutral" size="xs">PRIORIDADE 3</Badge>
              </div>
              <p className="text-2xl font-black text-almox-saida mt-2 tabular-nums">
                {formatCurrency(abcStats.classC.val)}
              </p>
              <p className="text-[11px] text-almox-aco mt-1">
                {abcStats.classC.count} materiais ({roundPrecision(abcStats.classC.pct, 1)}% do capital)
              </p>
            </div>
          </div>

          {/* Gráfico Combinado Pareto ABC */}
          <div className="bg-almox-papel-2 p-5 border border-almox-tinta shadow-card">
            <h3 className="font-display font-bold text-xs uppercase tracking-wider text-almox-tinta mb-1">
              GRÁFICO DE PARETO DA CURVA ABC (TOP 15 MATERIAIS DE MAIOR IMPACTO)
            </h3>
            <p className="font-mono text-[10px] text-almox-aco mb-4 uppercase">
              BARRAS INDICAM O VALOR EM R$ E A LINHA DEMONSTRA O PERCENTUAL ACUMULADO.
            </p>
            <div className="h-64 w-full font-mono text-xs">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={abcChartData} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 10 }} />
                  <YAxis yAxisId="right" orientation="right" unit="%" tick={{ fontSize: 10 }} domain={[0, 100]} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar yAxisId="left" dataKey="Valor (R$)" fill="#181714" />
                  <Line yAxisId="right" type="monotone" dataKey="% Acumulada" stroke="#D13B2E" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Ações e Tabela ABC */}
          <div className="bg-almox-papel-2 p-3 border border-almox-tinta flex items-center justify-between print:hidden font-mono text-xs">
            <span className="text-almox-aco">
              TOTAL DE ITENS ANALISADOS: <strong className="text-almox-tinta">{abcData.length}</strong>
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => exportAbcToExcel(abcData)}
                icon="excel"
              >
                EXPORTAR EXCEL
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => window.print()}
                icon="print"
              >
                IMPRIMIR A4
              </Button>
            </div>
          </div>

          <div className="bg-almox-papel-2 border border-almox-tinta overflow-hidden shadow-card">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse font-mono">
                <thead className="bg-almox-papel border-b-2 border-almox-tinta text-almox-tinta font-bold uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3 text-center">CLASSE</th>
                    <th className="py-2.5 px-3">CÓDIGO</th>
                    <th className="py-2.5 px-4 font-sans font-semibold">MATERIAL</th>
                    <th className="py-2.5 px-4 text-right">SALDO</th>
                    <th className="py-2.5 px-4 text-right">VALOR EM ESTOQUE</th>
                    <th className="py-2.5 px-4 text-right">% DO TOTAL</th>
                    <th className="py-2.5 px-4 text-right">% ACUMULADA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-almox-linha">
                  {abcData.map((item) => (
                    <tr key={item.material.id} className="hover:bg-almox-papel transition-colors">
                      <td className="py-2 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 font-bold text-[10px] border ${
                            item.abcClass === 'A'
                              ? 'bg-almox-sinal text-almox-tinta border-almox-tinta'
                              : item.abcClass === 'B'
                              ? 'bg-almox-papel-3 text-almox-tinta border-almox-linha'
                              : 'bg-almox-papel text-almox-aco border-almox-linha'
                          }`}
                        >
                          CLASSE {item.abcClass}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-bold text-almox-tinta">
                        {item.material.code}
                      </td>
                      <td className="py-2 px-4 font-sans font-semibold text-almox-tinta">
                        {item.material.name}
                      </td>
                      <td className="py-2 px-4 text-right font-bold text-almox-tinta tabular-nums">
                        {formatNumber(item.currentStock)} {item.material.unit}
                      </td>
                      <td className="py-2 px-4 text-right font-bold text-almox-status-ok tabular-nums">
                        {formatCurrency(item.totalValue)}
                      </td>
                      <td className="py-2 px-4 text-right text-almox-aco tabular-nums">
                        {item.itemPercentage}%
                      </td>
                      <td className="py-2 px-4 text-right font-bold text-almox-tinta tabular-nums">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono">
            <div className="bg-almox-papel-2 p-5 border-2 border-almox-status-critico">
              <span className="text-[10px] font-bold text-almox-status-critico uppercase tracking-wider block">
                CAPITAL IMOBILIZADO SEM GIRO ({staleThresholdDays}+ DIAS)
              </span>
              <p className="text-2xl sm:text-3xl font-black text-almox-status-critico mt-2 tabular-nums">
                {formatCurrency(totalImmobilizedStale)}
              </p>
              <p className="text-xs text-almox-aco mt-1 font-sans">
                Recursos financeiros parados na prateleira sem consumo recente.
              </p>
            </div>

            <div className="bg-almox-papel-2 p-5 border border-almox-linha">
              <span className="text-[10px] font-bold text-almox-aco uppercase tracking-wider block">
                TOTAL DE ITENS ESTAGfilterADOS
              </span>
              <p className="text-2xl sm:text-3xl font-black text-almox-tinta mt-2 tabular-nums">
                {staleData.length} materiais
              </p>
              <p className="text-xs text-almox-aco mt-1 font-sans">
                Materiais ativos que possuem saldo mas não registraram saída no período.
              </p>
            </div>
          </div>

          {/* Filtro do Período de Corte e Exportação */}
          <div className="bg-almox-papel-2 p-3 border border-almox-tinta flex flex-wrap items-center justify-between gap-3 print:hidden font-mono text-xs">
            <div className="flex items-center gap-2 text-almox-tinta">
              <span className="uppercase text-[11px] font-bold">Sem saída há mais de:</span>
              <select
                value={staleThresholdDays}
                onChange={(e) => setStaleThresholdDays(Number(e.target.value))}
                className="h-8 px-2.5 bg-almox-papel border border-almox-linha font-bold text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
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
                icon="excel"
              >
                EXPORTAR EXCEL
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => window.print()}
                icon="print"
              >
                IMPRIMIR
              </Button>
            </div>
          </div>

          {/* Tabela de Itens Parados */}
          <div className="bg-almox-papel-2 border border-almox-tinta overflow-hidden shadow-card">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse font-mono">
                <thead className="bg-almox-papel border-b-2 border-almox-tinta text-almox-tinta font-bold uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">CÓDIGO</th>
                    <th className="py-2.5 px-4 font-sans font-semibold">MATERIAL</th>
                    <th className="py-2.5 px-3">CATEGORIA</th>
                    <th className="py-2.5 px-4 text-right">SALDO PARADO</th>
                    <th className="py-2.5 px-4 text-right">CUSTO UNITÁRIO</th>
                    <th className="py-2.5 px-4 text-right">CAPITAL IMOBILIZADO</th>
                    <th className="py-2.5 px-4 text-center">ÚLTIMA SAÍDA</th>
                    <th className="py-2.5 px-3 text-center">DIAS SEM GIRO</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-almox-linha">
                  {staleData.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-almox-aco font-sans">
                        Excelente! Não há materiais parados há mais de {staleThresholdDays} dias.
                      </td>
                    </tr>
                  ) : (
                    staleData.map((item) => (
                      <tr key={item.material.id} className="hover:bg-almox-papel transition-colors">
                        <td className="py-2 px-3 font-bold text-almox-tinta">
                          {item.material.code}
                        </td>
                        <td className="py-2 px-4 font-sans font-semibold text-almox-tinta">
                          {item.material.name}
                        </td>
                        <td className="py-2 px-3 text-almox-aco uppercase text-[10px]">
                          {item.material.category}
                        </td>
                        <td className="py-2 px-4 text-right font-bold text-almox-tinta tabular-nums">
                          {formatNumber(item.currentStock)} {item.material.unit}
                        </td>
                        <td className="py-2 px-4 text-right text-almox-aco tabular-nums">
                          {formatCurrency(item.material.unitCost)}
                        </td>
                        <td className="py-2 px-4 text-right font-bold text-almox-status-critico tabular-nums">
                          {formatCurrency(item.immobilizedValue)}
                        </td>
                        <td className="py-2 px-4 text-center text-almox-aco">
                          {item.lastExitDate ? formatDate(item.lastExitDate) : 'Nunca teve saída'}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <Badge variant="danger" size="xs">
                            {item.daysWithoutExit >= 999 ? 'SEM SAÍDA' : `${item.daysWithoutExit} DIAS`}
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
          <div className="bg-almox-papel-2 p-3 border border-almox-tinta flex flex-wrap items-center justify-between gap-3 print:hidden font-mono text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 bg-almox-papel px-2.5 h-8 border border-almox-linha">
                <span className="text-almox-aco uppercase font-bold text-[10px]">DE:</span>
                <input
                  type="date"
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                  className="bg-transparent font-bold text-xs text-almox-tinta focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-almox-papel px-2.5 h-8 border border-almox-linha">
                <span className="text-almox-aco uppercase font-bold text-[10px]">ATÉ:</span>
                <input
                  type="date"
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                  className="bg-transparent font-bold text-xs text-almox-tinta focus:outline-none"
                />
              </div>

              <select
                value={periodType}
                onChange={(e) => setPeriodType(e.target.value as 'ALL' | 'IN' | 'OUT')}
                className="h-8 px-2.5 bg-almox-papel border border-almox-linha text-xs uppercase font-bold text-almox-tinta focus:border-almox-tinta focus:outline-none"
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
                icon="excel"
              >
                EXPORTAR EXCEL
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => window.print()}
                icon="print"
              >
                IMPRIMIR
              </Button>
            </div>
          </div>

          {/* Cards de Métricas do Período */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono">
            <div className="bg-almox-papel-2 p-4 border border-almox-status-ok">
              <div className="flex items-center gap-1.5 text-almox-status-ok text-xs font-bold uppercase">
                <Icon name="arrow-down" size={14} /> ENTRADAS NO PERÍODO
              </div>
              <p className="text-xl font-black text-almox-status-ok mt-2 tabular-nums">
                {formatCurrency(periodStats.totalInValue)}
              </p>
              <p className="text-[11px] text-almox-aco mt-1">
                VOLUME: <strong>{formatNumber(periodStats.totalInQty)}</strong> UN/KG
              </p>
            </div>

            <div className="bg-almox-papel-2 p-4 border border-almox-saida">
              <div className="flex items-center gap-1.5 text-almox-saida text-xs font-bold uppercase">
                <Icon name="arrow-up" size={14} /> SAÍDAS NO PERÍODO
              </div>
              <p className="text-xl font-black text-almox-saida mt-2 tabular-nums">
                {formatCurrency(periodStats.totalOutValue)}
              </p>
              <p className="text-[11px] text-almox-aco mt-1">
                VOLUME: <strong>{formatNumber(periodStats.totalOutQty)}</strong> UN/KG
              </p>
            </div>

            <div className="bg-almox-papel-2 p-4 border border-almox-tinta col-span-2 sm:col-span-1">
              <div className="flex items-center gap-1.5 text-almox-tinta text-xs font-bold uppercase">
                SALDO LÍQUIDO DO PERÍODO
              </div>
              <p className={`text-xl font-black mt-2 tabular-nums ${periodStats.netValue >= 0 ? 'text-almox-status-ok' : 'text-almox-status-critico'}`}>
                {formatCurrency(periodStats.netValue)}
              </p>
              <p className="text-[11px] text-almox-aco mt-1">
                VARIAÇÃO: <strong>{formatNumber(periodStats.netQuantity)}</strong>
              </p>
            </div>
          </div>

          {/* Tabela de Movimentações */}
          <div className="bg-almox-papel-2 border border-almox-tinta overflow-hidden shadow-card">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse font-mono">
                <thead className="bg-almox-papel border-b-2 border-almox-tinta text-almox-tinta font-bold uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">DATA</th>
                    <th className="py-2.5 px-3 text-center">TIPO</th>
                    <th className="py-2.5 px-3">DOCUMENTO</th>
                    <th className="py-2.5 px-4 font-sans font-semibold">MATERIAL</th>
                    <th className="py-2.5 px-4 text-right">QUANTIDADE</th>
                    <th className="py-2.5 px-4 font-sans font-semibold">CONTRAPARTE</th>
                    <th className="py-2.5 px-4 font-sans font-semibold">RESPONSÁVEL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-almox-linha">
                  {periodFilteredMovements.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-almox-aco font-sans">
                        Nenhuma movimentação registrada no intervalo selecionado.
                      </td>
                    </tr>
                  ) : (
                    periodFilteredMovements.map((mov) => {
                      const mat = materialsMap.get(mov.materialId);
                      const isEntry = mov.type === 'IN';

                      return (
                        <tr key={mov.id} className="hover:bg-almox-papel transition-colors">
                          <td className="py-2 px-3 text-almox-aco whitespace-nowrap tabular-nums">
                            {formatDate(mov.date)}
                          </td>
                          <td className="py-2 px-3 text-center">
                            {isEntry ? (
                              <Badge variant="success" size="xs">+ ENTRADA</Badge>
                            ) : (
                              <Badge variant="saida" size="xs">- SAÍDA</Badge>
                            )}
                          </td>
                          <td className="py-2 px-3 font-bold text-almox-tinta">
                            {mov.document}
                          </td>
                          <td className="py-2 px-4 font-sans">
                            <span className="font-semibold text-almox-tinta block">{mat?.name || 'Material'}</span>
                            <span className="font-mono text-[10px] text-almox-aco">[{mat?.code}]</span>
                          </td>
                          <td className="py-2 px-4 text-right font-bold tabular-nums">
                            <span className={isEntry ? 'text-almox-status-ok' : 'text-almox-saida'}>
                              {isEntry ? '+' : '-'}{formatNumber(mov.quantity)} {mat?.unit}
                            </span>
                          </td>
                          <td className="py-2 px-4 text-almox-tinta font-sans">
                            {mov.counterparty}
                          </td>
                          <td className="py-2 px-4 text-almox-aco font-sans">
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
