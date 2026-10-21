import React, { useState, useMemo } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  useInventoryStore,
  useComputedMaterials,
} from '../store/useInventoryStore';
import { AnimatedCounter } from '../components/dashboard/AnimatedCounter';
import { formatNumber, formatDate, formatCurrency } from '../lib/formatters';
import { exportStockToExcel } from '../lib/excel';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import {
  Boxes,
  AlertTriangle,
  ArrowLeftRight,
  ShoppingCart,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  ChevronDown,
  Printer,
  FileSpreadsheet,
  TrendingUp,
  FileText,
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const materials = useInventoryStore((state) => state.materials);
  const movements = useInventoryStore((state) => state.movements);
  const purchases = useInventoryStore((state) => state.purchases);
  const computedList = useComputedMaterials();

  // Alternância do gráfico: 'valor' ou 'quantidade'
  const [chartMode, setChartMode] = useState<'valor' | 'movimentacoes'>('valor');

  // Estado do acordeão de relatórios
  const [openAccordion, setOpenAccordion] = useState<string | null>('posicao');

  // 1. Cálculos de KPI
  const totalMaterialsCount = materials.filter((m) => m.active).length;
  const belowMinCount = computedList.filter((m) => m.needsReplenishment).length;

  // Movimentações no mês atual (Outubro/2026)
  const currentMonthMovements = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    return movements.filter((m) => {
      const d = new Date(m.date);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    }).length;
  }, [movements]);

  // Solicitações pendentes (Rascunho, Enviada, Aprovada, Comprada)
  const pendingPurchasesCount = purchases.filter(
    (p) => p.status !== 'Recebida' && p.status !== 'Cancelada'
  ).length;

  // 2. Gráfico "Fluxo de Estoque" por mês (últimos 6 meses dinâmicos)
  const chartData = useMemo(() => {
    const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const now = new Date();
    const last6Months: Array<{ year: number; month: number; label: string }> = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      last6Months.push({
        year: d.getFullYear(),
        month: d.getMonth(),
        label: monthNames[d.getMonth()],
      });
    }

    // Map para lookup de custo de cada material
    const costMap = new Map(materials.map((m) => [m.id, m.unitCost || 0]));

    let cumulativeStockValue = computedList.reduce(
      (sum, item) => sum + item.material.initialStock * (item.material.unitCost || 0),
      0
    );

    return last6Months.map((slot) => {
      const monthMovements = movements.filter((m) => {
        const d = new Date(m.date);
        return d.getMonth() === slot.month && d.getFullYear() === slot.year;
      });

      const inMovements = monthMovements.filter((m) => m.type === 'IN');
      const outMovements = monthMovements.filter((m) => m.type === 'OUT');

      const inCount = inMovements.length;
      const outCount = outMovements.length;

      const inValue = inMovements.reduce(
        (sum, m) => sum + m.quantity * (costMap.get(m.materialId) || 0),
        0
      );
      const outValue = outMovements.reduce(
        (sum, m) => sum + m.quantity * (costMap.get(m.materialId) || 0),
        0
      );

      cumulativeStockValue = Math.max(0, cumulativeStockValue + inValue - outValue);

      return {
        mes: slot.label,
        'Entradas (R$)': Math.round(inValue),
        'Saídas (R$)': Math.round(outValue),
        'Valor Total em Estoque': Math.round(cumulativeStockValue),
        'Entradas (Qtd)': inCount,
        'Saídas (Qtd)': outCount,
        'Nº Total de Lançamentos': inCount + outCount,
      };
    });
  }, [movements, materials, computedList]);

  // 3. Alertas de Reposição (Top 6 itens mais críticos)
  const topCriticalAlerts = useMemo(() => {
    return computedList
      .filter((c) => c.needsReplenishment)
      .sort((a, b) => {
        if (a.status === 'Zerado' && b.status !== 'Zerado') return -1;
        if (b.status === 'Zerado' && a.status !== 'Zerado') return 1;
        return a.ratio - b.ratio;
      })
      .slice(0, 6);
  }, [computedList]);

  // 4. Últimas 5 movimentações
  const recentMovements = useMemo(() => {
    const materialsMap = new Map(materials.map((m) => [m.id, m]));
    return [...movements]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5)
      .map((m) => ({
        ...m,
        material: materialsMap.get(m.materialId),
      }));
  }, [movements, materials]);

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Título do Painel Inicial */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sige border border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 font-display">
            Painel de Controle de Estoque
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Visão consolidada em tempo real dos fluxos, níveis críticos e movimentações
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400">Atualizado agora</span>
          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
        </div>
      </div>

      {/* PAINEL EM DUAS COLUNAS CONFORME SIGE LITE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ================= COLUNA DA ESQUERDA (8/12) ================= */}
        <div className="lg:col-span-8 space-y-6">
          {/* Card Principal: Gráfico Fluxo de Estoque */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sige border border-gray-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-base font-bold text-gray-900 font-display flex items-center gap-2">
                  <TrendingUp size={18} className="text-purple-600" />
                  Fluxo de Estoque
                </h3>
                <p className="text-xs text-gray-500">
                  Comparativo mensal de entradas, saídas e evolução do saldo
                </p>
              </div>

              {/* Alternador "Valor (R$) | Nº de movimentações" */}
              <div className="flex items-center p-1 bg-gray-100 rounded-xl self-start sm:self-auto text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setChartMode('valor')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    chartMode === 'valor'
                      ? 'bg-white text-sige-purple shadow-xs font-bold'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Valor (R$)
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('movimentacoes')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    chartMode === 'movimentacoes'
                      ? 'bg-white text-sige-purple shadow-xs font-bold'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Nº de movimentações
                </button>
              </div>
            </div>

            {/* Gráfico Recharts: Barras verdes (entradas), laranjas (saídas) e linha azul */}
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis dataKey="mes" tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(val) =>
                      chartMode === 'valor'
                        ? `R$ ${(val / 1000).toFixed(0)}k`
                        : `${val}`
                    }
                  />
                  <Tooltip
                    formatter={(value: unknown) =>
                      typeof value === 'number'
                        ? chartMode === 'valor'
                          ? formatCurrency(value)
                          : formatNumber(value)
                        : String(value ?? '')
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                  {chartMode === 'valor' ? (
                    <>
                      <Bar
                        dataKey="Entradas (R$)"
                        fill="#22C55E"
                        radius={[4, 4, 0, 0]}
                        barSize={20}
                      />
                      <Bar
                        dataKey="Saídas (R$)"
                        fill="#F97316"
                        radius={[4, 4, 0, 0]}
                        barSize={20}
                      />
                      <Line
                        type="monotone"
                        dataKey="Valor Total em Estoque"
                        stroke="#3B82F6"
                        strokeWidth={3}
                        dot={{ r: 4, fill: '#3B82F6' }}
                      />
                    </>
                  ) : (
                    <>
                      <Bar
                        dataKey="Entradas (Qtd)"
                        fill="#22C55E"
                        radius={[4, 4, 0, 0]}
                        barSize={20}
                      />
                      <Bar
                        dataKey="Saídas (Qtd)"
                        fill="#F97316"
                        radius={[4, 4, 0, 0]}
                        barSize={20}
                      />
                      <Line
                        type="monotone"
                        dataKey="Nº Total de Lançamentos"
                        stroke="#3B82F6"
                        strokeWidth={3}
                        dot={{ r: 4, fill: '#3B82F6' }}
                      />
                    </>
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 4 Cards de KPI com Números Grandes e Links Roxos no Rodapé */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* KPI 1: Materiais Cadastrados */}
            <div className="bg-white p-5 rounded-2xl shadow-sige border border-gray-100 flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Materiais
                </span>
                <div className="w-8 h-8 rounded-lg bg-purple-50 text-sige-purple flex items-center justify-center">
                  <Boxes size={18} />
                </div>
              </div>
              <div className="my-3">
                <span className="text-3xl font-black text-gray-900 font-display">
                  <AnimatedCounter end={totalMaterialsCount} />
                </span>
              </div>
              <NavLink
                to="/planilha"
                className="text-xs font-bold text-sige-purple hover:text-purple-900 flex items-center gap-1 pt-2 border-t border-gray-50 group"
              >
                <span>Ver Planilha</span>
                <ChevronRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
              </NavLink>
            </div>

            {/* KPI 2: Abaixo do Mínimo (Vermelho) */}
            <div className="bg-white p-5 rounded-2xl shadow-sige border border-red-100 flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-red-600 uppercase tracking-wider">
                  Abaixo do Mínimo
                </span>
                <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
                  <AlertTriangle size={18} />
                </div>
              </div>
              <div className="my-3">
                <span className="text-3xl font-black text-sige-critical font-display">
                  <AnimatedCounter end={belowMinCount} />
                </span>
              </div>
              <NavLink
                to="/reposicao"
                className="text-xs font-bold text-sige-purple hover:text-purple-900 flex items-center gap-1 pt-2 border-t border-gray-50 group"
              >
                <span>Reposição</span>
                <ChevronRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
              </NavLink>
            </div>

            {/* KPI 3: Movimentações no Mês */}
            <div className="bg-white p-5 rounded-2xl shadow-sige border border-gray-100 flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Movimentações Mês
                </span>
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <ArrowLeftRight size={18} />
                </div>
              </div>
              <div className="my-3">
                <span className="text-3xl font-black text-gray-900 font-display">
                  <AnimatedCounter end={currentMonthMovements} />
                </span>
              </div>
              <NavLink
                to="/movimentacoes"
                className="text-xs font-bold text-sige-purple hover:text-purple-900 flex items-center gap-1 pt-2 border-t border-gray-50 group"
              >
                <span>Ver Ficha Geral</span>
                <ChevronRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
              </NavLink>
            </div>

            {/* KPI 4: Solicitações Pendentes */}
            <div className="bg-white p-5 rounded-2xl shadow-sige border border-gray-100 flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Compras Pendentes
                </span>
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <ShoppingCart size={18} />
                </div>
              </div>
              <div className="my-3">
                <span className="text-3xl font-black text-amber-700 font-display">
                  <AnimatedCounter end={pendingPurchasesCount} />
                </span>
              </div>
              <NavLink
                to="/compras"
                className="text-xs font-bold text-sige-purple hover:text-purple-900 flex items-center gap-1 pt-2 border-t border-gray-50 group"
              >
                <span>Ver Solicitações</span>
                <ChevronRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
              </NavLink>
            </div>
          </div>

          {/* Últimas Movimentações (5 mais recentes) */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sige border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-gray-900 font-display">
                  Últimas Movimentações
                </h3>
                <p className="text-xs text-gray-500">
                  Registros mais recentes de entrada e saída no almoxarifado
                </p>
              </div>
              <NavLink
                to="/movimentacoes"
                className="text-xs font-bold text-sige-purple hover:underline"
              >
                Ver todas
              </NavLink>
            </div>

            <div className="divide-y divide-gray-100">
              {recentMovements.map((m) => (
                <div
                  key={m.id}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-gray-50/60 rounded-xl px-2 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        m.type === 'IN'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {m.type === 'IN' ? (
                        <ArrowDownLeft size={18} className="stroke-[2.5]" />
                      ) : (
                        <ArrowUpRight size={18} className="stroke-[2.5]" />
                      )}
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900 text-xs sm:text-sm">
                        {m.material?.name || 'Material'}
                      </p>
                      <p className="text-[11px] text-gray-400">
                        {m.document} • {m.counterparty} • {formatDate(m.date)}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span
                      className={`font-bold text-xs sm:text-sm ${
                        m.type === 'IN' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {m.type === 'IN' ? '+' : '-'}
                      {formatNumber(m.quantity)} {m.material?.unit || 'un'}
                    </span>
                    <span className="block text-[10px] text-gray-400">
                      por {m.responsible}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ================= COLUNA DA DIREITA (4/12) ================= */}
        <div className="lg:col-span-4 space-y-6">
          {/* Card: Alertas de Reposição (Top 6 itens da referência) */}
          <div className="bg-white rounded-2xl shadow-sige border border-gray-100 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-gray-900 font-display flex items-center gap-1.5">
                  <AlertTriangle size={16} className="text-sige-critical" />
                  Alertas de Reposição
                </h3>
                <p className="text-[11px] text-gray-400">Itens em situação mais urgente</p>
              </div>

              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-red-100 text-red-700">
                {topCriticalAlerts.length} críticos
              </span>
            </div>

            <div className="divide-y divide-gray-100">
              {topCriticalAlerts.length === 0 ? (
                <div className="p-8 text-center text-xs text-gray-400">
                  Nenhum alerta pendente no momento.
                </div>
              ) : (
                topCriticalAlerts.map((item) => {
                  const mat = item.material;
                  const percentage =
                    mat.minStock > 0
                      ? Math.min(100, Math.round((item.currentStock / mat.minStock) * 100))
                      : 100;

                  return (
                    <div
                      key={mat.id}
                      onClick={() => navigate('/reposicao')}
                      className="p-3.5 hover:bg-purple-50/20 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div>
                          <p className="text-xs font-semibold text-gray-900 group-hover:text-sige-purple transition-colors">
                            {mat.name}
                          </p>
                          <p className="text-[10px] text-gray-400 font-mono">{mat.code}</p>
                        </div>

                        {/* Saldo em vermelho e mínimo em cinza: ex "5 / 50" */}
                        <div className="text-right whitespace-nowrap">
                          <span className="text-xs font-bold text-red-600">
                            {formatNumber(item.currentStock)}
                          </span>
                          <span className="text-xs font-medium text-gray-400">
                            {' '}/ {formatNumber(mat.minStock)} {mat.unit}
                          </span>
                        </div>
                      </div>

                      {/* Mini Barra de Progresso */}
                      <div className="w-full bg-gray-100 h-1 rounded-full overflow-hidden mt-1.5">
                        <div
                          className={`h-full rounded-full ${
                            item.status === 'Zerado'
                              ? 'bg-red-950 w-0'
                              : item.status === 'Crítico'
                              ? 'bg-red-500'
                              : 'bg-amber-500'
                          }`}
                          style={{ width: `${Math.max(item.status === 'Zerado' ? 0 : 5, percentage)}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Link Roxo "Ver Todos" no rodapé */}
            <div className="p-3.5 bg-gray-50/80 border-t border-gray-100 text-center">
              <NavLink
                to="/reposicao"
                className="text-xs font-bold text-sige-purple hover:text-purple-900 inline-flex items-center gap-1"
              >
                <span>Ver Todos os Alertas</span>
                <ChevronRight size={14} />
              </NavLink>
            </div>
          </div>

          {/* Acordeão "Relatórios" com Opção de Imprimir ou Exportar Excel */}
          <div className="bg-white rounded-2xl shadow-sige border border-gray-100 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-gray-100">
              <h3 className="text-sm font-bold text-gray-900 font-display flex items-center gap-2">
                <FileText size={16} className="text-purple-600" />
                Relatórios Rápidos
              </h3>
              <p className="text-[11px] text-gray-400">Exportação e impressão direta</p>
            </div>

            <div className="divide-y divide-gray-100 text-xs">
              {/* Relatório 1: Posição de Estoque */}
              <div className="p-3.5">
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion((prev) => (prev === 'posicao' ? null : 'posicao'))
                  }
                  className="w-full flex items-center justify-between text-left font-semibold text-gray-800"
                >
                  <span>1. Posição Atual de Estoque</span>
                  {openAccordion === 'posicao' ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>
                {openAccordion === 'posicao' && (
                  <div className="mt-2.5 pt-2 border-t border-gray-100 text-gray-500 space-y-2">
                    <p className="text-[11px]">
                      Saldos atuais, custos unitários e valor total de todos os materiais.
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => exportStockToExcel(computedList, 'Posicao_Estoque.xlsx')}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold text-[11px]"
                      >
                        <FileSpreadsheet size={13} />
                        Excel
                      </button>
                      <button
                        onClick={() => navigate('/planilha')}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100 font-semibold text-[11px]"
                      >
                        <Printer size={13} />
                        Imprimir
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Relatório 2: Movimentação por Período */}
              <div className="p-3.5">
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion((prev) => (prev === 'movimentacoes' ? null : 'movimentacoes'))
                  }
                  className="w-full flex items-center justify-between text-left font-semibold text-gray-800"
                >
                  <span>2. Movimentação por Período</span>
                  {openAccordion === 'movimentacoes' ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>
                {openAccordion === 'movimentacoes' && (
                  <div className="mt-2.5 pt-2 border-t border-gray-100 text-gray-500 space-y-2">
                    <p className="text-[11px]">
                      Histórico completo de entradas, saídas e ajustes com responsáveis.
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => navigate('/movimentacoes')}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100 font-semibold text-[11px]"
                      >
                        <FileText size={13} />
                        Abrir Histórico
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Relatório 3: Itens para Reposição */}
              <div className="p-3.5">
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion((prev) => (prev === 'reposicao' ? null : 'reposicao'))
                  }
                  className="w-full flex items-center justify-between text-left font-semibold text-gray-800"
                >
                  <span>3. Itens para Reposição</span>
                  {openAccordion === 'reposicao' ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>
                {openAccordion === 'reposicao' && (
                  <div className="mt-2.5 pt-2 border-t border-gray-100 text-gray-500 space-y-2">
                    <p className="text-[11px]">
                      Materiais zerados, críticos e baixos com cálculo de compra sugerida.
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => navigate('/reposicao')}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100 font-semibold text-[11px]"
                      >
                        <Printer size={13} />
                        Acessar Painel
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Relatório 4: Solicitações de Compra */}
              <div className="p-3.5">
                <button
                  type="button"
                  onClick={() =>
                    setOpenAccordion((prev) => (prev === 'compras' ? null : 'compras'))
                  }
                  className="w-full flex items-center justify-between text-left font-semibold text-gray-800"
                >
                  <span>4. Solicitações de Compra</span>
                  {openAccordion === 'compras' ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>
                {openAccordion === 'compras' && (
                  <div className="mt-2.5 pt-2 border-t border-gray-100 text-gray-500 space-y-2">
                    <p className="text-[11px]">
                      Listagem de pedidos oficiais emitidos, valores e status de atendimento.
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => navigate('/compras')}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100 font-semibold text-[11px]"
                      >
                        <FileText size={13} />
                        Ver Solicitações
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
