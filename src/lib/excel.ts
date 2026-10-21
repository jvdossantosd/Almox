import * as XLSX from 'xlsx';
import { MaterialStockComputed, PurchaseRequest, Material, UnitType } from '../types';
import { parseLocaleNumber } from './formatters';

const VALID_UNITS: Set<string> = new Set(['un', 'kg', 'm', 'L', 'cx', 'pç']);

/**
 * Exporta a planilha de estoque para arquivo .xlsx com formatação profissional
 */
export function exportStockToExcel(
  stockList: MaterialStockComputed[],
  fileName = 'estoque_materiais.xlsx'
) {
  const data = stockList.map((item) => ({
    'Código': item.material.code,
    'Material': item.material.name,
    'Categoria': item.material.category,
    'Unidade': item.material.unit,
    'Entradas': item.totalIn,
    'Saídas': item.totalOut,
    'Saldo Atual': item.currentStock,
    'Estoque Mínimo': item.material.minStock,
    'Status': item.status,
    'Localização': item.material.location || '-',
    'Fornecedor Padrão': item.material.defaultSupplier || '-',
    'Custo Unit. (R$)': item.material.unitCost,
    'Valor Total (R$)': item.totalValue,
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Estoque');

  // Largura das colunas
  worksheet['!cols'] = [
    { wch: 12 }, // Código
    { wch: 32 }, // Material
    { wch: 18 }, // Categoria
    { wch: 8 },  // Unidade
    { wch: 12 }, // Entradas
    { wch: 12 }, // Saídas
    { wch: 14 }, // Saldo
    { wch: 15 }, // Mínimo
    { wch: 12 }, // Status
    { wch: 16 }, // Localização
    { wch: 24 }, // Fornecedor
    { wch: 16 }, // Custo
    { wch: 18 }, // Total
  ];

  XLSX.writeFile(workbook, fileName);
}

/**
 * Exporta a ficha Kardex de movimentações para arquivo .xlsx
 */
export function exportKardexToExcel(
  material: Material,
  ledgerRows: Array<{
    date: string;
    document: string;
    description: string;
    inQty: number | string;
    outQty: number | string;
    balance: number;
    responsible: string;
  }>,
  fileName?: string
) {
  const data = ledgerRows.map((r) => ({
    'Data': r.date,
    'Documento': r.document,
    'Histórico': r.description,
    'Entrada': r.inQty,
    'Saída': r.outQty,
    'Saldo Acumulado': r.balance,
    'Responsável': r.responsible,
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, `Kardex - ${material.code}`);

  worksheet['!cols'] = [
    { wch: 14 },
    { wch: 16 },
    { wch: 35 },
    { wch: 12 },
    { wch: 12 },
    { wch: 16 },
    { wch: 20 },
  ];

  XLSX.writeFile(workbook, fileName || `Kardex_${material.code}.xlsx`);
}

/**
 * Exporta a solicitação de compra para arquivo .xlsx
 */
export function exportPurchaseRequestToExcel(
  request: PurchaseRequest,
  materialsMap: Map<string, Material>,
  fileName?: string
) {
  const data = request.items.map((item, index) => {
    const mat = materialsMap.get(item.materialId);
    const total = item.quantity * item.estimatedUnitCost;
    return {
      'Item': index + 1,
      'Código': mat?.code || '-',
      'Material': mat?.name || 'Item não encontrado',
      'Unidade': mat?.unit || 'un',
      'Qtd. Solicitada': item.quantity,
      'Custo Unit. Estimado (R$)': item.estimatedUnitCost,
      'Total Estimado (R$)': total,
      'Observações': item.notes || '',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, request.number);

  worksheet['!cols'] = [
    { wch: 8 },  // Item
    { wch: 14 }, // Código
    { wch: 30 }, // Material
    { wch: 8 },  // Unidade
    { wch: 16 }, // Qtd
    { wch: 22 }, // Custo Unit
    { wch: 20 }, // Total
    { wch: 30 }, // Obs
  ];

  XLSX.writeFile(workbook, fileName || `Solicitacao_${request.number}.xlsx`);
}

/**
 * Importa materiais de arquivo Excel (.xlsx ou .xls) com decodificação segura via ArrayBuffer
 * e suporte completo a vírgula decimal pt-BR ('14,50', '1.250,00', etc.).
 */
export function parseMaterialsExcel(file: File): Promise<Partial<Material>[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const buffer = e.target?.result as ArrayBuffer;
        const workbook = XLSX.read(buffer, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawJson: Record<string, unknown>[] = XLSX.utils.sheet_to_json(worksheet);

        const parsed: Partial<Material>[] = rawJson.map((row) => {
          const rawUnit = String(row['Unidade'] || row['Un.'] || row['unit'] || 'un').trim();
          const unit: UnitType = VALID_UNITS.has(rawUnit) ? (rawUnit as UnitType) : 'un';

          return {
            code: String(row['Código'] || row['Codigo'] || row['code'] || '').trim(),
            name: String(row['Material'] || row['Nome'] || row['name'] || '').trim(),
            category: String(row['Categoria'] || row['category'] || 'Geral').trim(),
            unit,
            minStock: parseLocaleNumber(
              (row['Estoque Mínimo'] ?? row['Minimo'] ?? row['minStock']) as string | number,
              0
            ),
            initialStock: parseLocaleNumber(
              (row['Estoque Inicial'] ?? row['Saldo'] ?? row['initialStock']) as string | number,
              0
            ),
            location: String(row['Localização'] || row['Localizacao'] || row['location'] || '').trim(),
            defaultSupplier: String(row['Fornecedor Padrão'] || row['Fornecedor'] || row['defaultSupplier'] || '').trim(),
            unitCost: parseLocaleNumber(
              (row['Custo Unit. (R$)'] ?? row['Custo Unit.'] ?? row['Custo'] ?? row['unitCost']) as string | number,
              0
            ),
            active: true,
          };
        });

        resolve(parsed.filter((p) => Boolean(p.name && p.code)));
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
}
