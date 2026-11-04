import React, { useState, useMemo } from 'react';
import {
  useInventoryStore,
  useComputedMaterials,
} from '../../store/useInventoryStore';
import { exportKardexToExcel } from '../../lib/excel';
import { formatNumber, formatDate, formatCurrency } from '../../lib/formatters';
import { roundPrecision } from '../../lib/calculations';
import { Button } from '../ui/Button';
import { Stamp } from '../ui/Stamp';

export const KardexCard: React.FC = () => {
  const materials = useInventoryStore((state) => state.materials);
  const movements = useInventoryStore((state) => state.movements);
  const settings = useInventoryStore((state) => state.settings);
  const computedList = useComputedMaterials();

  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(
    materials[0]?.id || ''
  );
  const [startDateStr, setStartDateStr] = useState<string>('');
  const [endDateStr, setEndDateStr] = useState<string>('');

  const currentComputed = computedList.find(
    (c) => c.material.id === selectedMaterialId
  );
  const currentMaterial = currentComputed?.material;

  // Filtragem e ordenação cronológica das movimentações do material
  const { ledgerRows, initialBalanceForPeriod } = useMemo(() => {
    if (!currentMaterial) return { ledgerRows: [], initialBalanceForPeriod: 0 };

    const matMovements = movements
      .filter((m) => m.materialId === currentMaterial.id)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const startDate = startDateStr ? new Date(`${startDateStr}T00:00:00`) : null;
    const endDate = endDateStr ? new Date(`${endDateStr}T23:59:59.999`) : null;

    // Calcular saldo acumulado até a data inicial do filtro
    let runningBalance = currentMaterial.initialStock;
    const rowsBeforePeriod: typeof matMovements = [];
    const rowsInPeriod: typeof matMovements = [];

    matMovements.forEach((m) => {
      const mDate = new Date(m.date);
      if (startDate && mDate < startDate) {
        rowsBeforePeriod.push(m);
        if (m.type === 'IN') runningBalance = roundPrecision(runningBalance + m.quantity, 4);
        if (m.type === 'OUT') runningBalance = roundPrecision(runningBalance - m.quantity, 4);
      } else if (!endDate || mDate <= endDate) {
        rowsInPeriod.push(m);
      }
    });

    const initialBal = roundPrecision(runningBalance, 4);

    // Gerar linhas da tabela com saldo acumulado passo a passo
    let currentBal = initialBal;
    const rows = rowsInPeriod.map((m) => {
      const inQty = m.type === 'IN' ? m.quantity : 0;
      const outQty = m.type === 'OUT' ? m.quantity : 0;
      currentBal = roundPrecision(currentBal + inQty - outQty, 4);

      let historyText = m.counterparty || '';
      if (m.isAdjustment) {
        historyText = `[Ajuste de Balanço] ${m.notes || historyText}`;
      } else if (m.notes) {
        historyText += ` (${m.notes})`;
      }

      return {
        id: m.id,
        date: formatDate(m.date),
        document: m.document,
        description: historyText,
        inQty: inQty > 0 ? formatNumber(inQty) : '-',
        outQty: outQty > 0 ? formatNumber(outQty) : '-',
        rawIn: inQty,
        rawOut: outQty,
        balance: currentBal,
        responsible: m.responsible,
      };
    });

    return { ledgerRows: rows, initialBalanceForPeriod: initialBal };
  }, [currentMaterial, movements, startDateStr, endDateStr]);

  const handleExportExcel = () => {
    if (!currentMaterial) return;
    const rowsToExport = [
      {
        date: startDateStr ? formatDate(startDateStr) : 'Início',
        document: 'SALDO-INICIAL',
        description: 'Saldo anterior / inicial acumulado',
        inQty: '-',
        outQty: '-',
        balance: initialBalanceForPeriod,
        responsible: 'Sistema',
      },
      ...ledgerRows,
    ];
    exportKardexToExcel(
      currentMaterial,
      rowsToExport,
      `Kardex_${currentMaterial.code}_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  };

  if (!currentMaterial) {
    return (
      <div className="bg-almox-papel-2 border border-almox-linha p-8 text-center text-almox-aco font-mono text-sm">
        NENHUM MATERIAL CADASTRADO PARA EXIBIR FICHA KARDEX.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controles de Seleção e Período (Ocultos na impressão) */}
      <div className="bg-almox-papel-2 border border-almox-tinta p-4 sm:p-5 flex flex-col md:flex-row items-stretch md:items-end justify-between gap-4 print:hidden">
        <div className="flex-1 max-w-md">
          <label className="block font-display text-xs uppercase tracking-wider text-almox-tinta font-semibold mb-1">
            Selecione o Material da Ficha
          </label>
          <select
            value={selectedMaterialId}
            onChange={(e) => setSelectedMaterialId(e.target.value)}
            className="w-full h-10 px-3 bg-almox-papel border border-almox-tinta font-mono text-xs sm:text-sm text-almox-tinta focus:outline-none"
          >
            {materials
              .filter((m) => m.active)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  [{m.code}] {m.name} ({m.unit})
                </option>
              ))}
          </select>
        </div>

        {/* Filtro de Período e Botões */}
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-almox-aco font-semibold mb-1">
              Data Inicial
            </label>
            <input
              type="date"
              value={startDateStr}
              onChange={(e) => setStartDateStr(e.target.value)}
              className="h-10 px-3 bg-almox-papel border border-almox-linha font-mono text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-almox-aco font-semibold mb-1">
              Data Final
            </label>
            <input
              type="date"
              value={endDateStr}
              onChange={(e) => setEndDateStr(e.target.value)}
              className="h-10 px-3 bg-almox-papel border border-almox-linha font-mono text-xs text-almox-tinta focus:border-almox-tinta focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="md"
              onClick={handleExportExcel}
              icon="table"
              title="Exportar dados para planilha Excel"
            >
              Excel
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={() => window.print()}
              icon="printer"
              title="Imprimir Ficha Kardex em folha A4"
            >
              IMPRIMIR A4
            </Button>
          </div>
        </div>
      </div>

      {/* FICHA KARDEX OFICIAL (ASPECTO DE FICHA DE PAPEL PAUTADA COM LINHAS FINAS) */}
      <div className="relative bg-almox-papel-2 border-2 border-almox-tinta p-6 sm:p-10 shadow-card print:border-2 print:border-black print:p-6 print:shadow-none">
        {/* Furo de prateleira mecânico no topo central */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none">
          <div className="w-3.5 h-3.5 rounded-full border-2 border-almox-tinta bg-almox-papel shadow-inner" />
        </div>

        {/* Cabeçalho Oficial do Kardex */}
        <div className="border-b-2 border-almox-tinta pb-5 mb-5 pt-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="font-mono text-xs uppercase tracking-widest font-bold text-almox-aco">
                  SISTEMA DE CONTROLE DE MATERIAIS — {settings.companyName || 'ALMOX'}
                </span>
              </div>
              <h1 className="font-display font-semibold text-2xl sm:text-3xl text-almox-tinta uppercase tracking-tight">
                FICHA DE PRATELEIRA / KARDEX INDIVIDUAL
              </h1>
              <p className="font-mono text-xs text-almox-aco mt-0.5">
                LIVRO RAZÃO DE CONTROLE FÍSICO-FINANCEIRO DE ESTOQUE
              </p>
            </div>

            <div className="flex items-center sm:items-end flex-col gap-1.5 shrink-0">
              <Stamp label="CONTROLADO" variant="default" size="sm" angle={2} />
              <span className="font-mono text-[11px] text-almox-aco">
                EMISSÃO: {formatDate(new Date())}
              </span>
            </div>
          </div>

          {/* Dados Mestres do Material em Grade Técnica */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 mt-6 p-4 bg-almox-papel border border-almox-tinta font-mono text-xs">
            <div>
              <span className="text-[10px] uppercase font-bold text-almox-aco block">CÓDIGO</span>
              <span className="font-bold text-sm text-almox-tinta">{currentMaterial.code}</span>
            </div>

            <div className="sm:col-span-2">
              <span className="text-[10px] uppercase font-bold text-almox-aco block">MATERIAL</span>
              <span className="font-bold text-sm text-almox-tinta truncate block">
                {currentMaterial.name}
              </span>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-almox-aco block">UNIDADE</span>
              <span className="font-bold text-sm text-almox-tinta uppercase">
                {currentMaterial.unit}
              </span>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-almox-aco block">ESTOQUE MÍNIMO</span>
              <span className="font-bold text-sm text-almox-status-baixo">
                {formatNumber(currentMaterial.minStock)} {currentMaterial.unit}
              </span>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-almox-aco block">SALDO ATUAL</span>
              <span className="font-bold text-base text-almox-tinta">
                {formatNumber(currentComputed?.currentStock ?? 0)} {currentMaterial.unit}
              </span>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-almox-aco block">LOCALIZAÇÃO</span>
              <span className="font-semibold text-almox-tinta">
                {currentMaterial.location || 'NÃO DEFINIDA'}
              </span>
            </div>

            <div className="sm:col-span-2">
              <span className="text-[10px] uppercase font-bold text-almox-aco block">FORNECEDOR PADRÃO</span>
              <span className="font-semibold text-almox-tinta truncate block">
                {currentMaterial.defaultSupplier || 'GERAL'}
              </span>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-almox-aco block">CUSTO UNITÁRIO</span>
              <span className="font-bold text-almox-tinta">
                {formatCurrency(currentMaterial.unitCost || 0)}
              </span>
            </div>

            <div className="sm:col-span-2">
              <span className="text-[10px] uppercase font-bold text-almox-aco block">VALOR EM ESTOQUE</span>
              <span className="font-bold text-base text-almox-status-ok">
                {formatCurrency(currentComputed?.totalValue || 0)}
              </span>
            </div>
          </div>
        </div>

        {/* Tabela do Livro Razão Kardex com Linhas Pautadas */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono">
            <thead>
              <tr className="border-y-2 border-almox-tinta bg-almox-papel text-almox-tinta uppercase text-[11px] font-bold">
                <th className="py-2.5 px-3">DATA</th>
                <th className="py-2.5 px-3">DOCUMENTO</th>
                <th className="py-2.5 px-4 font-sans font-semibold">HISTÓRICO / CONTRAPARTE</th>
                <th className="py-2.5 px-3 text-right">ENTRADA (+)</th>
                <th className="py-2.5 px-3 text-right">SAÍDA (-)</th>
                <th className="py-2.5 px-4 text-right bg-almox-papel-3 font-bold">
                  SALDO ACUMULADO
                </th>
                <th className="py-2.5 px-3 font-sans font-semibold">RESPONSÁVEL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-almox-linha">
              {/* Saldo Inicial / Anterior */}
              <tr className="bg-almox-papel/50 italic text-almox-aco">
                <td className="py-2.5 px-3 tabular-nums">
                  {startDateStr ? formatDate(startDateStr) : 'INÍCIO'}
                </td>
                <td className="py-2.5 px-3 font-bold">SALDO-INICIAL</td>
                <td className="py-2.5 px-4 font-sans not-italic text-almox-aco">
                  Saldo anterior / inicial acumulado em estoque
                </td>
                <td className="py-2.5 px-3 text-right">-</td>
                <td className="py-2.5 px-3 text-right">-</td>
                <td className="py-2.5 px-4 text-right font-bold text-almox-tinta tabular-nums bg-almox-papel-3/70">
                  {formatNumber(initialBalanceForPeriod)} {currentMaterial.unit}
                </td>
                <td className="py-2.5 px-3 font-sans not-italic text-almox-aco">SISTEMA</td>
              </tr>

              {/* Movimentações do Período */}
              {ledgerRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-almox-aco font-sans">
                    Nenhuma movimentação registrada no período selecionado.
                  </td>
                </tr>
              ) : (
                ledgerRows.map((row) => (
                  <tr key={row.id} className="hover:bg-almox-papel transition-colors">
                    <td className="py-2.5 px-3 whitespace-nowrap text-almox-tinta tabular-nums">
                      {row.date}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-almox-tinta">
                      {row.document}
                    </td>
                    <td className="py-2.5 px-4 font-sans text-almox-tinta">
                      {row.description}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-almox-status-ok tabular-nums">
                      {row.inQty !== '-' ? `+${row.inQty}` : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-almox-saida tabular-nums">
                      {row.outQty !== '-' ? `-${row.outQty}` : '-'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-bold text-almox-tinta tabular-nums bg-almox-papel-3/50">
                      {formatNumber(row.balance)} {currentMaterial.unit}
                    </td>
                    <td className="py-2.5 px-3 font-sans text-almox-aco">{row.responsible}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé com Assinaturas para Impressão A4 */}
        <div className="mt-12 pt-8 border-t-2 border-almox-tinta grid grid-cols-2 gap-8 text-center font-mono">
          <div>
            <div className="border-b border-almox-tinta mx-auto w-3/4 mb-2"></div>
            <p className="text-xs font-bold text-almox-tinta uppercase">RESPONSÁVEL PELO ESTOQUE</p>
            <p className="text-[10px] text-almox-aco uppercase">ALMOXARIFADO CENTRAL</p>
          </div>
          <div>
            <div className="border-b border-almox-tinta mx-auto w-3/4 mb-2"></div>
            <p className="text-xs font-bold text-almox-tinta uppercase">CONFERIDO POR (AUDITORIA)</p>
            <p className="text-[10px] text-almox-aco uppercase">CONTROLE INTERNO DE MATERIAIS</p>
          </div>
        </div>
      </div>
    </div>
  );
};
