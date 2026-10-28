import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useInventoryStore,
  useComputedMaterials,
} from '../store/useInventoryStore';
import { formatCurrency, formatDate } from '../lib/formatters';
import { exportStockToExcel } from '../lib/excel';
import { PageHeader } from '../components/layout/PageHeader';
import { ShelfTag } from '../components/ui/ShelfTag';
import { Stamp } from '../components/ui/Stamp';
import { Button } from '../components/ui/Button';
import { Icon } from '../components/common/Icon';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const materials = useInventoryStore((state) => state.materials);
  const movements = useInventoryStore((state) => state.movements);
  const purchases = useInventoryStore((state) => state.purchases);
  const computedList = useComputedMaterials();

  // Modo do gráfico divergente: 'quantidade' ou 'valor'
  const [chartMode, setChartMode] = useState<'quantidade' | 'valor'>('quantidade');

  // 1. Contagens operacionais
  const activeMaterials = useMemo(() => materials.filter((m) => m.active), [materials]);
  const totalMaterialsCount = activeMaterials.length;

  const zeradoList = useMemo(() => computedList.filter((m) => m.status === 'Zerado'), [computedList]);
  const criticoList = useMemo(() => computedList.filter((m) => m.status === 'Crítico'), [computedList]);
  const baixoList = useMemo(() => computedList.filter((m) => m.status === 'Baixo'), [computedList]);
  const okList = useMemo(() => computedList.filter((m) => m.status === 'OK'), [computedList]);

  const itemsNeedingReplenishment = zeradoList.length + criticoList.length + baixoList.length;

  // Valor total imobilizado
  const totalStockValue = useMemo(() => {
    return computedList.reduce((sum, item) => sum + item.totalValue, 0);
  }, [computedList]);

  // Movimentações no mês atual
  const currentMonthMovements = useMemo(() => {
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();
    return movements.filter((m) => {
      const d = new Date(m.date);
      return d.getMonth() === curMonth && d.getFullYear() === curYear;
    }).length;
  }, [movements]);

  // Solicitações de compra em andamento
  const openPurchasesCount = useMemo(() => {
    return purchases.filter((p) => p.status !== 'Recebida' && p.status !== 'Cancelada').length;
  }, [purchases]);

  // 2. Fila das 6 etiquetas mais urgentes
  const urgentQueue = useMemo(() => {
    // Ordena: Zerados primeiro, depois Críticos, depois Baixos
    return [...computedList]
      .filter((m) => m.needsReplenishment)
      .sort((a, b) => {
        const order = { Zerado: 0, Crítico: 1, Baixo: 2, OK: 3 };
        const diff = order[a.status] - order[b.status];
        if (diff !== 0) return diff;
        return a.ratio - b.ratio;
      })
      .slice(0, 6);
  }, [computedList]);

  // 3. Proporções para a Barra Única de Situação
  const situationBar = useMemo(() => {
    const total = totalMaterialsCount || 1;
    return {
      zeradoPct: (zeradoList.length / total) * 100,
      criticoPct: (criticoList.length / total) * 100,
      baixoPct: (baixoList.length / total) * 100,
      okPct: (okList.length / total) * 100,
    };
  }, [totalMaterialsCount, zeradoList, criticoList, baixoList, okList]);

  // 4. Dados para o Gráfico Divergente (Últimos 6 meses)
  // Entradas ficam positivas (para cima), Saídas ficam negativas (para baixo)
  const divergentChartData = useMemo(() => {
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

    const costMap = new Map(materials.map((m) => [m.id, m.unitCost || 0]));

    return last6Months.map((slot) => {
      const monthMovements = movements.filter((m) => {
        const d = new Date(m.date);
        return d.getMonth() === slot.month && d.getFullYear() === slot.year;
      });

      const inMovements = monthMovements.filter((m) => m.type === 'IN');
      const outMovements = monthMovements.filter((m) => m.type === 'OUT');

      if (chartMode === 'quantidade') {
        const inQty = inMovements.reduce((sum, m) => sum + m.quantity, 0);
        const outQty = outMovements.reduce((sum, m) => sum + m.quantity, 0);
        const netBalance = inQty - outQty;

        return {
          month: slot.label,
          entradas: inQty,
          saidas: -outQty, // Negativo para projetar abaixo do eixo zero
          saldoLiquido: netBalance,
        };
      } else {
        const inVal = inMovements.reduce((sum, m) => sum + m.quantity * (costMap.get(m.materialId) || 0), 0);
        const outVal = outMovements.reduce((sum, m) => sum + m.quantity * (costMap.get(m.materialId) || 0), 0);
        const netVal = inVal - outVal;

        return {
          month: slot.label,
          entradas: Math.round(inVal),
          saidas: -Math.round(outVal),
          saldoLiquido: Math.round(netVal),
        };
      }
    });
  }, [movements, materials, chartMode]);

  // 5. Linha do Tempo Vertical (Últimas 8 movimentações)
  const recentTimeline = useMemo(() => {
    const materialsMap = new Map(materials.map((m) => [m.id, m]));
    return [...movements]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 8)
      .map((mov) => ({
        ...mov,
        material: materialsMap.get(mov.materialId),
      }));
  }, [movements, materials]);

  return (
    <div className="space-y-8 animate-in fade-in duration-150">
      {/* Cabeçalho Cartaz Almox */}
      <PageHeader
        title="PAINEL DO ALMOXARIFADO"
        contextLine={`${totalMaterialsCount} materiais no galpão · ${itemsNeedingReplenishment} pedem reposição`}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon="excel"
              onClick={() => exportStockToExcel(computedList)}
            >
              Exportar Livro
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon="cart"
              onClick={() => navigate('/reposicao')}
            >
              Quadro de Reposição
            </Button>
          </div>
        }
      />

      {/* BLOCO HERO ASSIMÉTRICO: "HOJE NO GALPÃO" */}
      <section className="bg-almox-papel-2 border-2 border-almox-tinta rounded-almox p-6 shadow-hard grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Lado Esquerdo: Número Gigante de Alerta */}
        <div className="lg:col-span-5 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-almox-linha pb-6 lg:pb-0 lg:pr-6">
          <div className="flex items-center gap-2 text-almox-aco text-xs font-mono font-bold uppercase tracking-wider mb-2">
            <span className="w-2 h-2 bg-almox-critico rounded-full animate-ping" />
            <span>SITUAÇÃO DO DIA · ATENÇÃO REQUERIDA</span>
          </div>

          <div className="flex items-baseline gap-3 my-2">
            <span className="font-mono font-black text-6xl sm:text-7xl lg:text-8xl text-almox-tinta tracking-tight tabular-nums leading-none">
              {itemsNeedingReplenishment}
            </span>
            <div className="flex flex-col">
              <span className="font-condensed font-black text-lg sm:text-xl text-almox-tinta uppercase leading-tight">
                ITENS ABAIXO DO MÍNIMO
              </span>
              <span className="font-mono text-xs text-almox-aco uppercase">
                {zeradoList.length} zerados · {criticoList.length} críticos
              </span>
            </div>
          </div>

          <div className="mt-4">
            <Button
              variant="primary"
              size="md"
              icon="cart"
              onClick={() => navigate('/compras')}
              className="w-full sm:w-auto"
            >
              GERAR SOLICITAÇÃO DE COMPRA
            </Button>
          </div>
        </div>

        {/* Lado Direito: Barra Proporcional de Situação do Galpão */}
        <div className="lg:col-span-7 flex flex-col justify-center space-y-4">
          <div className="flex justify-between items-center text-xs font-mono uppercase tracking-wider text-almox-aco font-semibold">
            <span>DISTRIBUIÇÃO DE SALDO POR RISCO</span>
            <span>{totalMaterialsCount} MATERIAIS TOTAIS</span>
          </div>

          {/* Barra Única Proporcional */}
          <div className="w-full h-7 bg-almox-papel-3 border-2 border-almox-tinta rounded-almox-sm overflow-hidden flex shadow-inner">
            {situationBar.zeradoPct > 0 && (
              <div
                style={{ width: `${situationBar.zeradoPct}%` }}
                className="h-full hazard-stripes transition-all"
                title={`Zerados: ${zeradoList.length} (${situationBar.zeradoPct.toFixed(1)}%)`}
              />
            )}
            {situationBar.criticoPct > 0 && (
              <div
                style={{ width: `${situationBar.criticoPct}%` }}
                className="h-full bg-almox-critico transition-all"
                title={`Críticos: ${criticoList.length} (${situationBar.criticoPct.toFixed(1)}%)`}
              />
            )}
            {situationBar.baixoPct > 0 && (
              <div
                style={{ width: `${situationBar.baixoPct}%` }}
                className="h-full bg-almox-baixo transition-all"
                title={`Baixos: ${baixoList.length} (${situationBar.baixoPct.toFixed(1)}%)`}
              />
            )}
            {situationBar.okPct > 0 && (
              <div
                style={{ width: `${situationBar.okPct}%` }}
                className="h-full bg-almox-ok transition-all"
                title={`OK: ${okList.length} (${situationBar.okPct.toFixed(1)}%)`}
              />
            )}
          </div>

          {/* Legenda com Números das Categorias */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="w-3 h-3 rounded-[1px] hazard-stripes border border-almox-tinta" />
              <span className="text-almox-tinta font-bold">{zeradoList.length}</span>
              <span className="text-almox-aco text-[10px] uppercase">Zerados</span>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="w-3 h-3 rounded-[1px] bg-almox-critico" />
              <span className="text-almox-tinta font-bold">{criticoList.length}</span>
              <span className="text-almox-aco text-[10px] uppercase">Críticos</span>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="w-3 h-3 rounded-[1px] bg-almox-baixo" />
              <span className="text-almox-tinta font-bold">{baixoList.length}</span>
              <span className="text-almox-aco text-[10px] uppercase">Baixos</span>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="w-3 h-3 rounded-[1px] bg-almox-ok" />
              <span className="text-almox-tinta font-bold">{okList.length}</span>
              <span className="text-almox-aco text-[10px] uppercase">Normais</span>
            </div>
          </div>
        </div>
      </section>

      {/* RÉGUA DE KPIS TIPOGRÁFICOS: Separados por Linhas Finas (SEM CAIXAS) */}
      <section className="border-y-2 border-almox-tinta py-5 select-none bg-almox-papel-2/60">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-almox-linha">
          {/* KPI 1 */}
          <div className="px-4 py-2 sm:py-0 flex flex-col">
            <span className="font-mono text-[10px] uppercase tracking-widest text-almox-aco font-bold">
              VALOR TOTAL EM ESTOQUE
            </span>
            <span className="font-mono font-bold text-2xl sm:text-3xl text-almox-tinta tabular-nums mt-1">
              {formatCurrency(totalStockValue)}
            </span>
            <span className="text-[11px] text-almox-aco font-mono mt-0.5">
              Custo histórico imobilizado
            </span>
          </div>

          {/* KPI 2 */}
          <div className="px-4 py-2 sm:py-0 flex flex-col">
            <span className="font-mono text-[10px] uppercase tracking-widest text-almox-aco font-bold">
              MATERIAIS REGISTRADOS
            </span>
            <span className="font-mono font-bold text-2xl sm:text-3xl text-almox-tinta tabular-nums mt-1">
              {totalMaterialsCount}
            </span>
            <span className="text-[11px] text-almox-aco font-mono mt-0.5">
              Itens ativos no catálogo
            </span>
          </div>

          {/* KPI 3 */}
          <div className="px-4 py-2 sm:py-0 flex flex-col">
            <span className="font-mono text-[10px] uppercase tracking-widest text-almox-aco font-bold">
              MOVIMENTAÇÕES NO MÊS
            </span>
            <span className="font-mono font-bold text-2xl sm:text-3xl text-almox-tinta tabular-nums mt-1">
              {currentMonthMovements}
            </span>
            <span className="text-[11px] text-almox-aco font-mono mt-0.5">
              Entradas e saídas registradas
            </span>
          </div>

          {/* KPI 4 */}
          <div className="px-4 py-2 sm:py-0 flex flex-col">
            <span className="font-mono text-[10px] uppercase tracking-widest text-almox-aco font-bold">
              SOLICITAÇÕES ABERTAS
            </span>
            <span className="font-mono font-bold text-2xl sm:text-3xl text-almox-tinta tabular-nums mt-1">
              {openPurchasesCount}
            </span>
            <span className="text-[11px] text-almox-aco font-mono mt-0.5">
              Ordens pendentes de compra
            </span>
          </div>
        </div>
      </section>

      {/* FILA DE REPOSIÇÃO: 6 Etiquetas mais urgentes em linha rolável */}
      <section className="space-y-3">
        <div className="flex items-center justify-between border-b border-almox-linha pb-2">
          <div className="flex items-center gap-2">
            <h3 className="font-condensed font-black text-xl uppercase tracking-wider text-almox-tinta">
              FILA DE REPOSIÇÃO PRIORITÁRIA
            </h3>
            <span className="font-mono text-xs font-bold px-2 py-0.5 bg-almox-critico text-white rounded-almox-sm">
              TOP 6
            </span>
          </div>
          <button
            onClick={() => navigate('/reposicao')}
            className="font-condensed font-bold text-xs uppercase tracking-wider text-almox-tinta hover:text-almox-aco flex items-center gap-1 transition-colors"
          >
            <span>Ver Quadro Completo</span>
            <Icon name="arrow-right" size="xs" />
          </button>
        </div>

        {urgentQueue.length === 0 ? (
          <div className="p-8 border-2 border-dashed border-almox-linha rounded-almox bg-almox-papel-2 text-center text-almox-aco font-mono text-sm">
            Nenhum material em nível crítico no momento. Todo o estoque opera acima da margem mínima.
          </div>
        ) : (
          <div className="overflow-x-auto pb-4 pt-1 flex gap-4 scrollbar-thin">
            {urgentQueue.map((item) => (
              <div key={item.material.id} className="min-w-[280px] max-w-[320px] flex-shrink-0">
                <ShelfTag
                  item={item}
                  onClick={() => navigate('/movimentacoes')}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* GRID INFERIOR: Gráfico Divergente à Esquerda vs Linha do Tempo à Direita */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-2">
        {/* GRÁFICO DIVERGENTE ENTRADAS × SAÍDAS */}
        <div className="lg:col-span-7 bg-almox-papel-2 border-2 border-almox-tinta rounded-almox p-5 shadow-hard flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-almox-linha pb-3 mb-4">
            <div>
              <h3 className="font-condensed font-black text-lg uppercase tracking-wider text-almox-tinta">
                FLUXO DIVERGENTE: ENTRADAS (+) × SAÍDAS (-)
              </h3>
              <p className="font-mono text-[11px] text-almox-aco">
                Entradas acima do eixo zero, saídas abaixo · Linha de saldo líquido
              </p>
            </div>

            {/* Alternador de Modo: Quantidade vs Valor */}
            <div className="inline-flex border border-almox-tinta rounded-almox-sm p-0.5 bg-almox-papel font-mono text-xs select-none">
              <button
                onClick={() => setChartMode('quantidade')}
                className={`px-2.5 py-1 font-bold uppercase rounded-[2px] transition-colors ${
                  chartMode === 'quantidade'
                    ? 'bg-almox-tinta text-almox-papel'
                    : 'text-almox-aco hover:text-almox-tinta'
                }`}
              >
                Qtd
              </button>
              <button
                onClick={() => setChartMode('valor')}
                className={`px-2.5 py-1 font-bold uppercase rounded-[2px] transition-colors ${
                  chartMode === 'valor'
                    ? 'bg-almox-tinta text-almox-papel'
                    : 'text-almox-aco hover:text-almox-tinta'
                }`}
              >
                R$
              </button>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={divergentChartData}
                margin={{ top: 15, right: 15, left: -10, bottom: 5 }}
                stackOffset="sign"
              >
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#66645C', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#181714', strokeWidth: 1.5 }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#66645C', fontSize: 10, fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#D8D3C6' }}
                  tickLine={false}
                  tickFormatter={(val) => (chartMode === 'valor' ? `R$${Math.abs(val)}` : String(Math.abs(val)))}
                />
                <Tooltip
                  formatter={(value: number, name: string) => {
                    const formatted = chartMode === 'valor' ? formatCurrency(Math.abs(value)) : Math.abs(value);
                    return [formatted, name];
                  }}
                  contentStyle={{
                    backgroundColor: '#FBFAF6',
                    border: '2px solid #181714',
                    borderRadius: '4px',
                    fontFamily: 'IBM Plex Mono',
                    fontSize: '11px',
                    boxShadow: '3px 3px 0 #181714',
                  }}
                />
                <Legend
                  wrapperStyle={{
                    fontFamily: 'IBM Plex Sans Condensed',
                    textTransform: 'uppercase',
                    fontSize: '11px',
                    fontWeight: 700,
                  }}
                />
                {/* Eixo Zero Horizontal Forte */}
                <ReferenceLine y={0} stroke="#181714" strokeWidth={2} />

                {/* Entradas Positivas (Acima do Eixo) */}
                <Bar
                  dataKey="entradas"
                  name="Entradas (+)"
                  fill="#2F7D4F"
                  radius={[2, 2, 0, 0]}
                  maxBarSize={36}
                />

                {/* Saídas Negativas (Abaixo do Eixo) */}
                <Bar
                  dataKey="saidas"
                  name="Saídas (-)"
                  fill="#3F5E8C"
                  radius={[0, 0, 2, 2]}
                  maxBarSize={36}
                />

                {/* Linha Contínua em Tinta para Saldo Líquido */}
                <Line
                  type="monotone"
                  dataKey="saldoLiquido"
                  name="Saldo Líquido"
                  stroke="#181714"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#FFD21F', stroke: '#181714', strokeWidth: 2 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* LINHA DO TEMPO VERTICAL COM CARIMBOS */}
        <div className="lg:col-span-5 bg-almox-papel-2 border-2 border-almox-tinta rounded-almox p-5 shadow-hard flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-almox-linha pb-3 mb-3">
            <h3 className="font-condensed font-black text-lg uppercase tracking-wider text-almox-tinta">
              EXTRATO DE MOVIMENTAÇÕES
            </h3>
            <button
              onClick={() => navigate('/movimentacoes')}
              className="font-condensed font-bold text-xs uppercase text-almox-aco hover:text-almox-tinta flex items-center gap-1"
            >
              <span>Ver Todas</span>
              <Icon name="arrow-right" size="xs" />
            </button>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[310px] pr-1">
            {recentTimeline.length === 0 ? (
              <p className="text-xs font-mono text-almox-aco text-center py-8">
                Nenhum lançamento recente registrado no almoxarifado.
              </p>
            ) : (
              recentTimeline.map((mov) => {
                const isEntry = mov.type === 'IN';
                return (
                  <div
                    key={mov.id}
                    className="p-2.5 bg-almox-papel border border-almox-linha rounded-almox-sm flex items-center justify-between gap-3 hover:border-almox-tinta transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      {/* Carimbo Mecânico da Ação */}
                      <Stamp
                        label={mov.isAdjustment ? 'AJUSTE' : isEntry ? 'ENTRADA' : 'SAÍDA'}
                        variant={mov.isAdjustment ? 'ajuste' : isEntry ? 'entrada' : 'saida'}
                        size="xs"
                        rotated={false}
                      />

                      <div className="flex flex-col">
                        <span className="font-condensed font-bold text-sm text-almox-tinta uppercase truncate max-w-[170px] sm:max-w-[220px]">
                          {mov.material?.name || 'Material'}
                        </span>
                        <span className="font-mono text-[10px] text-almox-aco">
                          {formatDate(mov.date)} · {mov.document || 'S/Doc'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end">
                      <span
                        className={`font-mono font-bold text-sm tabular-nums ${
                          isEntry ? 'text-almox-ok' : 'text-almox-saida'
                        }`}
                      >
                        {isEntry ? '+' : '-'}
                        {mov.quantity} {mov.material?.unit}
                      </span>
                      <span className="font-mono text-[9px] text-almox-aco uppercase truncate max-w-[90px]">
                        {mov.responsible || 'Operador'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
