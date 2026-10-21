import { format, parseISO, isValid } from 'date-fns';
import { ptBR } from 'date-fns/locale';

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

  // Detectar formato brasileiro: se tiver ponto e vírgula (ex: 1.250,50) ou só vírgula (ex: 1,5)
  if (cleaned.includes(',') && cleaned.includes('.')) {
    // 1.250,50 -> remove ponto dos milhares e troca vírgula por ponto
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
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
  return currencyFormatter.format(value);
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
    const match = dateInput.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      const [, year, month, day] = match;
      return `${day}/${month}/${year}`;
    }
    try {
      const d = parseISO(dateInput);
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
    const match = dateInput.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
    if (match) {
      const [, year, month, day, hours, minutes] = match;
      return `${day}/${month}/${year} ${hours}:${minutes}`;
    }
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
    const match = dateInput.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      return `${match[1]}-${match[2]}-${match[3]}`;
    }
    const d = parseISO(dateInput);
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
