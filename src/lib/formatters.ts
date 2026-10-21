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
 */
export function formatDate(dateInput: string | Date | undefined | null): string {
  if (!dateInput) return '-';
  try {
    const d = typeof dateInput === 'string' ? parseISO(dateInput) : dateInput;
    if (!isValid(d)) return '-';
    return format(d, 'dd/MM/yyyy', { locale: ptBR });
  } catch {
    return '-';
  }
}

/**
 * Formata string ISO ou Date para 'dd/MM/yyyy HH:mm'
 */
export function formatDateTime(dateInput: string | Date | undefined | null): string {
  if (!dateInput) return '-';
  try {
    const d = typeof dateInput === 'string' ? parseISO(dateInput) : dateInput;
    if (!isValid(d)) return '-';
    return format(d, 'dd/MM/yyyy HH:mm', { locale: ptBR });
  } catch {
    return '-';
  }
}

/**
 * Converte data para formato de input HTML `YYYY-MM-DD`
 */
export function toInputDateFormat(dateInput?: string | Date): string {
  const d = dateInput ? (typeof dateInput === 'string' ? parseISO(dateInput) : dateInput) : new Date();
  if (!isValid(d)) return new Date().toISOString().split('T')[0];
  return format(d, 'yyyy-MM-dd');
}
