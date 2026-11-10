import * as XLSX from 'xlsx';
import { MaterialStockComputed, PurchaseRequest, Material, UnitType, Movement } from '../types';
import { AbcItem, StaleMaterialItem } from './calculations';
import { parseLocaleNumber, formatDate } from './formatters';

const VALID_UNITS: Set<string> = new Set(['un', 'kg', 'm', 'L', 'cx', 'pç']);

/**
 * Neutraliza tentativa de injeção de fórmulas CSV/Excel (CWE-1236)
 * Se o valor for string e começar com =, +, -, @ ou quebras, prefixa com apóstrofo (')
 * Valores numéricos NUNCA recebem apóstrofo.
 */
export function sanitizeExcelValue(value: unknown): unknown {
  // Campos numéricos NUNCA recebem apóstrofo para preservar tipo número no Excel
  if (typeof value === 'number') return value;
  if (typeof value === 'boolean') return value;
  if (value === null || value === undefined) return value;

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^[=+\-@\t\r]/.test(trimmed)) {
      return `'${value}`;
    }
  }
  return value;
}

/**
 * Remove o prefixo apóstrofo de proteção caso exista, restaurando o texto original
 */
export function desanitizeExcelValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value).trim();
  if (str.startsWith("'") && /^[=+\-@\t\r]/.test(str.slice(1).trim())) {
    return str.slice(1).trim();
  }
  return str;
}

/**
 * Sanitiza o nome de uma aba do Excel:
 * - Limite de 31 caracteres
 * - Proibição de caracteres: \ / ? * [ ] :
 */
export function sanitizeSheetName(name: string): string {
  const cleaned = name.replace(/[\\/?*[\]:]/g, '_').trim();
  const truncated = cleaned.slice(0, 31).trim();
  return truncated || 'Planilha';
}

/**
 * Exporta a planilha de estoque para arquivo .xlsx com formatação profissional e proteção contra injeção
 */
export function exportStockToExcel(
  stockList: MaterialStockComputed[],
  fileName = 'estoque_materiais.xlsx'
) {
  const data = stockList.map((item) => ({
    'Código': sanitizeExcelValue(item.material.code),
    'Material': sanitizeExcelValue(item.material.name),
    'Categoria': sanitizeExcelValue(item.material.category),
    'Unidade': sanitizeExcelValue(item.material.unit),
    'Entradas': item.totalIn,
    'Saídas': item.totalOut,
    'Saldo Atual': item.currentStock,
    'Estoque Mínimo': item.material.minStock,
    'Status': sanitizeExcelValue(item.status),
    'Localização': sanitizeExcelValue(item.material.location || '-'),
    'Fornecedor Padrão': sanitizeExcelValue(item.material.defaultSupplier || '-'),
    'Custo Unit. (R$)': item.material.unitCost,
    'Valor Total (R$)': item.totalValue,
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sanitizeSheetName('Estoque'));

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
    'Data': sanitizeExcelValue(r.date),
    'Documento': sanitizeExcelValue(r.document),
    'Histórico': sanitizeExcelValue(r.description),
    'Entrada': typeof r.inQty === 'number' ? r.inQty : sanitizeExcelValue(r.inQty),
    'Saída': typeof r.outQty === 'number' ? r.outQty : sanitizeExcelValue(r.outQty),
    'Saldo Acumulado': r.balance,
    'Responsável': sanitizeExcelValue(r.responsible),
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  const safeSheetName = sanitizeSheetName(`Kardex - ${material.code}`);
  XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName);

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
      'Código': sanitizeExcelValue(mat?.code || '-'),
      'Material': sanitizeExcelValue(mat?.name || 'Item não encontrado'),
      'Unidade': sanitizeExcelValue(mat?.unit || 'un'),
      'Qtd. Solicitada': item.quantity,
      'Custo Unit. Estimado (R$)': item.estimatedUnitCost,
      'Total Estimado (R$)': total,
      'Observações': sanitizeExcelValue(item.notes || ''),
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  const safeSheetName = sanitizeSheetName(request.number);
  XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName);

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
 * Valida e processa dados brutos extraídos de planilha Excel com proteção de duplicidade e protótipo
 */
export function parseMaterialsData(rawJson: Record<string, unknown>[]): {
  valid: Partial<Material>[];
  invalid: { row: number; data: Record<string, unknown>; reason: string }[];
} {
  const valid: Partial<Material>[] = [];
  const invalid: { row: number; data: Record<string, unknown>; reason: string }[] = [];
  const seenCodes = new Set<string>();

  rawJson.forEach((row, idx) => {
    // Proteção contra Prototype Pollution
    if (
      Object.prototype.hasOwnProperty.call(row, '__proto__') ||
      Object.prototype.hasOwnProperty.call(row, 'constructor') ||
      Object.prototype.hasOwnProperty.call(row, 'prototype')
    ) {
      invalid.push({ row: idx + 2, data: {}, reason: 'Propriedade reservada detectada na linha' });
      return;
    }

    const rawCode = String(row['Código'] || row['Codigo'] || row['code'] || '').trim();
    const rawName = String(row['Material'] || row['Nome'] || row['name'] || '').trim();
    const code = desanitizeExcelValue(rawCode);
    const name = desanitizeExcelValue(rawName);

    if (!code || !name) {
      invalid.push({ row: idx + 2, data: row, reason: 'Código ou Nome do material ausente' });
      return;
    }

    const normalizedCode = code.toUpperCase();
    if (seenCodes.has(normalizedCode)) {
      invalid.push({ row: idx + 2, data: row, reason: `Código "${code}" duplicado na mesma planilha` });
      return;
    }
    seenCodes.add(normalizedCode);

    const rawUnit = String(row['Unidade'] || row['Un.'] || row['unit'] || 'un').trim();
    if (!VALID_UNITS.has(rawUnit)) {
      invalid.push({ row: idx + 2, data: row, reason: `Unidade inválida: "${rawUnit}"` });
      return;
    }

    valid.push({
      code,
      name,
      category: desanitizeExcelValue(row['Categoria'] || row['category'] || 'Geral'),
      unit: rawUnit as UnitType,
      minStock: parseLocaleNumber(
        (row['Estoque Mínimo'] ?? row['Minimo'] ?? row['minStock']) as string | number,
        0
      ),
      initialStock: parseLocaleNumber(
        (row['Estoque Inicial'] ?? row['Saldo'] ?? row['initialStock']) as string | number,
        0
      ),
      location: desanitizeExcelValue(row['Localização'] || row['Localizacao'] || row['location'] || ''),
      defaultSupplier: desanitizeExcelValue(row['Fornecedor Padrão'] || row['Fornecedor'] || row['defaultSupplier'] || ''),
      unitCost: parseLocaleNumber(
        (row['Custo Unit. (R$)'] ?? row['Custo Unit.'] ?? row['Custo'] ?? row['unitCost']) as string | number,
        0
      ),
      active: true,
    });
  });

  return { valid, invalid };
}

/**
 * Lê e valida um ArrayBuffer de arquivo Excel (.xlsx / .xls) de forma resiliente
 */
export function parseMaterialsFromBuffer(buffer: ArrayBuffer) {
  try {
    const workbook = XLSX.read(buffer, { type: 'array' });
    if (!workbook || !workbook.SheetNames || workbook.SheetNames.length === 0) {
      return { valid: [], invalid: [] };
    }
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return { valid: [], invalid: [] };
    }
    const worksheet = workbook.Sheets[firstSheetName];
    if (!worksheet) {
      return { valid: [], invalid: [] };
    }
    const rawJson: Record<string, unknown>[] = XLSX.utils.sheet_to_json(worksheet);
    return parseMaterialsData(rawJson);
  } catch {
    return { valid: [], invalid: [] };
  }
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
        const result = parseMaterialsFromBuffer(buffer);
        resolve(result.valid);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Exporta a Curva ABC para planilha Excel (.xlsx)
 */
export function exportAbcToExcel(abcList: AbcItem[], fileName = 'relatorio_curva_abc.xlsx') {
  const data = abcList.map((item) => ({
    'Classe': sanitizeExcelValue(item.abcClass),
    'Código': sanitizeExcelValue(item.material.code),
    'Material': sanitizeExcelValue(item.material.name),
    'Categoria': sanitizeExcelValue(item.material.category),
    'Saldo Atual': item.currentStock,
    'Unidade': sanitizeExcelValue(item.material.unit),
    'Custo Unit. (R$)': item.material.unitCost,
    'Valor Total (R$)': item.totalValue,
    '% do Total': `${item.itemPercentage}%`,
    '% Acumulada': `${item.cumulativePercentage}%`,
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sanitizeSheetName('Curva ABC'));

  worksheet['!cols'] = [
    { wch: 8 },  // Classe
    { wch: 12 }, // Código
    { wch: 32 }, // Material
    { wch: 18 }, // Categoria
    { wch: 12 }, // Saldo
    { wch: 8 },  // Unidade
    { wch: 14 }, // Custo
    { wch: 16 }, // Valor Total
    { wch: 12 }, // % Total
    { wch: 14 }, // % Acumulado
  ];

  XLSX.writeFile(workbook, fileName);
}

/**
 * Exporta relatório de itens parados sem saída para planilha Excel (.xlsx)
 */
export function exportStaleToExcel(
  staleList: StaleMaterialItem[],
  daysThreshold: number,
  fileName?: string
) {
  const data = staleList.map((item) => ({
    'Código': sanitizeExcelValue(item.material.code),
    'Material': sanitizeExcelValue(item.material.name),
    'Categoria': sanitizeExcelValue(item.material.category),
    'Saldo Parado': item.currentStock,
    'Unidade': sanitizeExcelValue(item.material.unit),
    'Custo Unit. (R$)': item.material.unitCost,
    'Capital Imobilizado (R$)': item.immobilizedValue,
    'Última Saída': item.lastExitDate ? formatDate(item.lastExitDate) : 'Nunca teve saída',
    'Dias Parado': item.daysWithoutExit >= 999 ? 'Sem saída registrada' : item.daysWithoutExit,
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sanitizeSheetName('Itens Parados'));

  worksheet['!cols'] = [
    { wch: 12 },
    { wch: 32 },
    { wch: 18 },
    { wch: 12 },
    { wch: 8 },
    { wch: 14 },
    { wch: 22 },
    { wch: 16 },
    { wch: 18 },
  ];

  XLSX.writeFile(workbook, fileName || `itens_parados_${daysThreshold}dias.xlsx`);
}

/**
 * Exporta movimentações filtradas por período para planilha Excel (.xlsx)
 */
export function exportPeriodMovementsToExcel(
  movements: Movement[],
  materialsMap: Map<string, Material>,
  fileName = 'movimentacoes_periodo.xlsx'
) {
  const data = movements.map((mov) => {
    const mat = materialsMap.get(mov.materialId);
    return {
      'Data': formatDate(mov.date),
      'Tipo': mov.type === 'IN' ? 'Entrada' : 'Saída',
      'Ajuste Balanço': mov.isAdjustment ? 'Sim' : 'Não',
      'Documento': sanitizeExcelValue(mov.document),
      'Código Material': sanitizeExcelValue(mat?.code || '-'),
      'Material': sanitizeExcelValue(mat?.name || 'Não identificado'),
      'Quantidade': mov.quantity,
      'Unidade': sanitizeExcelValue(mat?.unit || '-'),
      'Contraparte': sanitizeExcelValue(mov.counterparty),
      'Responsável': sanitizeExcelValue(mov.responsible),
      'Observações': sanitizeExcelValue(mov.notes || ''),
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sanitizeSheetName('Movimentações'));

  worksheet['!cols'] = [
    { wch: 12 },
    { wch: 10 },
    { wch: 14 },
    { wch: 16 },
    { wch: 14 },
    { wch: 30 },
    { wch: 12 },
    { wch: 8 },
    { wch: 22 },
    { wch: 18 },
    { wch: 30 },
  ];

  XLSX.writeFile(workbook, fileName);
}
