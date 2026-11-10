import { format, parseISO, isValid } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { PurchaseRequest, Material } from '../types';

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const integerFormatter = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 0,
});

/**
 * Converte qualquer entrada numérica ou string (inclusive com vírgula pt-BR '1,5'
 * ou formatos '1.250,50' ou 'R$ 1.250,50') em um número JavaScript float válido.
 * Retorna fallback (padrão 0) se não for um número válido.
 */
export function parseLocaleNumber(
  value: string | number | undefined | null,
  fallback = 0
): number {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'number') {
    return isNaN(value) ? fallback : value;
  }

  const trimmed = value.trim();
  if (trimmed === '') return fallback;

  // Remover símbolo de moeda, espaços normais e não-quebráveis
  let cleaned = trimmed
    .replace(/[R$\s\u00A0]/g, '');

  // Detectar formato brasileiro ou internacional: se tiver ponto e vírgula
  if (cleaned.includes(',') && cleaned.includes('.')) {
    if (cleaned.indexOf(',') < cleaned.indexOf('.')) {
      // Formato americano: 1,250.50 -> remove vírgula de milhar
      cleaned = cleaned.replace(/,/g, '');
    } else {
      // Formato brasileiro: 1.250,50 -> remove ponto de milhar e troca vírgula por ponto
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    }
  } else if (cleaned.includes(',')) {
    // 1,5 -> 1.5
    cleaned = cleaned.replace(',', '.');
  }

  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? fallback : parsed;
}

/**
 * Formata um valor numérico para moeda brasileira: R$ 1.234,56
 */
export function formatCurrency(value: number): string {
  if (isNaN(value)) return 'R$ 0,00';
  return currencyFormatter.format(value).replace(/\u00A0/g, ' ');
}

/**
 * Formata número com vírgula decimal pt-BR
 */
export function formatNumber(value: number, decimals = 2): string {
  if (isNaN(value)) return '0';
  if (Number.isInteger(value)) {
    return integerFormatter.format(value);
  }
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(value);
}

/**
 * Formata string ISO ou Date para 'dd/MM/yyyy'
 * Trata o bug de fuso horário UTC-3: se a string for no formato 'yyyy-MM-dd' ou 'yyyy-MM-ddT...',
 * extrai diretamente ano, mês e dia locais, impedindo recuo de data.
 */
export function formatDate(dateInput: string | Date | undefined | null): string {
  if (!dateInput) return '-';

  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    // Se for formato simples YYYY-MM-DD sem hora, preserva os componentes exatos
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [year, month, day] = trimmed.split('-');
      return `${day}/${month}/${year}`;
    }
    try {
      const d = parseISO(trimmed);
      if (!isValid(d)) return '-';
      return format(d, 'dd/MM/yyyy', { locale: ptBR });
    } catch {
      return '-';
    }
  }

  try {
    if (!isValid(dateInput)) return '-';
    return format(dateInput, 'dd/MM/yyyy', { locale: ptBR });
  } catch {
    return '-';
  }
}

/**
 * Formata string ISO ou Date para 'dd/MM/yyyy HH:mm'
 */
export function formatDateTime(dateInput: string | Date | undefined | null): string {
  if (!dateInput) return '-';

  if (typeof dateInput === 'string') {
    try {
      const d = parseISO(dateInput);
      if (!isValid(d)) return '-';
      return format(d, 'dd/MM/yyyy HH:mm', { locale: ptBR });
    } catch {
      return '-';
    }
  }

  try {
    if (!isValid(dateInput)) return '-';
    return format(dateInput, 'dd/MM/yyyy HH:mm', { locale: ptBR });
  } catch {
    return '-';
  }
}

/**
 * Converte data para formato de input HTML `YYYY-MM-DD` em fuso local
 */
export function toInputDateFormat(dateInput?: string | Date): string {
  if (!dateInput) {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
    const d = parseISO(trimmed);
    if (isValid(d)) {
      return format(d, 'yyyy-MM-dd');
    }
  } else if (isValid(dateInput)) {
    const year = dateInput.getFullYear();
    const month = String(dateInput.getMonth() + 1).padStart(2, '0');
    const day = String(dateInput.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  const fallback = new Date();
  return `${fallback.getFullYear()}-${String(fallback.getMonth() + 1).padStart(2, '0')}-${String(fallback.getDate()).padStart(2, '0')}`;
}

/**
 * Gera um texto estruturado, profissional e limpo pronto para copiar e enviar por WhatsApp ou E-mail
 */
export function formatPurchaseSummaryForCopy(
  purchase: PurchaseRequest,
  materialsMap: Map<string, Material>,
  companyName: string = 'Almox'
): string {
  const lines: string[] = [];
  lines.push(`*📋 SOLICITAÇÃO DE COMPRA: ${purchase.number}*`);
  lines.push(`*Empresa:* ${companyName}`);
  lines.push(`*Data:* ${formatDate(purchase.date)}`);
  lines.push(`*Prioridade:* ${purchase.priority}`);
  lines.push(`*Necessidade p/:* ${formatDate(purchase.desiredDate)}`);
  if (purchase.suggestedSupplier) {
    lines.push(`*Fornecedor Sugerido:* ${purchase.suggestedSupplier}`);
  }
  lines.push(`*Solicitante:* ${purchase.requester} (${purchase.department})`);
  if (purchase.justification) {
    lines.push(`*Justificativa:* ${purchase.justification}`);
  }

  lines.push('');
  lines.push('*📦 ITENS SOLICITADOS:*');

  let totalEst = 0;
  purchase.items.forEach((item, index) => {
    const mat = materialsMap.get(item.materialId);
    const name = mat ? mat.name : 'Material não encontrado';
    const code = mat ? `[${mat.code}] ` : '';
    const unit = mat ? mat.unit : 'un';
    const subtotal = item.quantity * (item.estimatedUnitCost || 0);
    totalEst += subtotal;

    lines.push(
      `${index + 1}. ${code}${name} - ${formatNumber(item.quantity)} ${unit}${
        item.estimatedUnitCost > 0
          ? ` (Est.: ${formatCurrency(item.estimatedUnitCost)}/${unit} = ${formatCurrency(subtotal)})`
          : ''
      }`
    );
  });

  lines.push('');
  lines.push(
    `*Total de Itens:* ${purchase.items.length} | *Valor Estimado:* ${formatCurrency(totalEst)}`
  );

  return lines.join('\n');
}
