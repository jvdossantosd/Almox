import React from 'react';
import { StockStatus, PurchaseStatus, PurchasePriority } from '../../types';
import { AlertCircle, AlertTriangle, CheckCircle2, XCircle, Clock, ShoppingBag, Truck } from 'lucide-react';

interface StatusBadgeProps {
  status: StockStatus;
  size?: 'sm' | 'md' | 'lg';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5 gap-1',
    md: 'text-xs font-semibold px-2.5 py-1 gap-1.5',
    lg: 'text-sm font-semibold px-3 py-1.5 gap-2',
  }[size];

  const iconSizes = {
    sm: 12,
    md: 14,
    lg: 16,
  }[size];

  switch (status) {
    case 'Zerado':
      return (
        <span
          className={`inline-flex items-center rounded-full bg-red-950/10 text-sige-zero border border-red-900/30 ${sizeClasses}`}
          title="Estoque totalmente zerado! Reposição emergencial requerida."
        >
          <XCircle size={iconSizes} className="text-sige-zero" />
          <span>Zerado</span>
        </span>
      );
    case 'Crítico':
      return (
        <span
          className={`inline-flex items-center rounded-full bg-red-100 text-sige-critical border border-red-300 ${sizeClasses}`}
          title="Estoque crítico (saldo menor que a metade do mínimo)"
        >
          <AlertCircle size={iconSizes} className="text-sige-critical" />
          <span>Crítico</span>
        </span>
      );
    case 'Baixo':
      return (
        <span
          className={`inline-flex items-center rounded-full bg-amber-100 text-amber-800 border border-amber-300 ${sizeClasses}`}
          title="Estoque baixo (saldo menor ou igual ao mínimo)"
        >
          <AlertTriangle size={iconSizes} className="text-amber-600" />
          <span>Baixo</span>
        </span>
      );
    case 'OK':
    default:
      return (
        <span
          className={`inline-flex items-center rounded-full bg-green-100 text-green-800 border border-green-300 ${sizeClasses}`}
          title="Estoque em nível adequado"
        >
          <CheckCircle2 size={iconSizes} className="text-green-600" />
          <span>OK</span>
        </span>
      );
  }
};

export const PurchaseStatusBadge: React.FC<{ status: PurchaseStatus }> = ({ status }) => {
  const styles: Record<
    PurchaseStatus,
    { bg: string; text: string; border: string; icon: React.ComponentType<{ size?: number; className?: string }> }
  > = {
    Rascunho: {
      bg: 'bg-gray-100',
      text: 'text-gray-700',
      border: 'border-gray-300',
      icon: Clock,
    },
    Enviada: {
      bg: 'bg-blue-100',
      text: 'text-blue-800',
      border: 'border-blue-300',
      icon: Clock,
    },
    Aprovada: {
      bg: 'bg-purple-100',
      text: 'text-purple-800',
      border: 'border-purple-300',
      icon: CheckCircle2,
    },
    Comprada: {
      bg: 'bg-indigo-100',
      text: 'text-indigo-800',
      border: 'border-indigo-300',
      icon: ShoppingBag,
    },
    Recebida: {
      bg: 'bg-green-100',
      text: 'text-green-800',
      border: 'border-green-300',
      icon: Truck,
    },
    Cancelada: {
      bg: 'bg-red-100',
      text: 'text-red-800',
      border: 'border-red-300',
      icon: XCircle,
    },
  };

  const config = styles[status] || styles.Rascunho;
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold gap-1.5 border ${config.bg} ${config.text} ${config.border}`}
    >
      <Icon size={13} />
      <span>{status}</span>
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: PurchasePriority }> = ({ priority }) => {
  switch (priority) {
    case 'Urgente':
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-red-100 text-red-700 border border-red-200">
          Urgente
        </span>
      );
    case 'Normal':
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
          Normal
        </span>
      );
    case 'Baixa':
    default:
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200">
          Baixa
        </span>
      );
  }
};
