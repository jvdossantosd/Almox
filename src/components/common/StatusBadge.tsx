import React from 'react';
import { StockStatus, PurchaseStatus, PurchasePriority } from '../../types';
import { Icon } from './Icon';

interface StatusBadgeProps {
  status: StockStatus;
  size?: 'sm' | 'md' | 'lg';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const sizeClasses = {
    sm: 'text-[10px] px-2 py-0.5 gap-1 border',
    md: 'text-xs font-mono font-bold px-2.5 py-0.5 gap-1.5 border-2',
    lg: 'text-sm font-mono font-bold px-3.5 py-1 gap-2 border-2',
  }[size];

  const iconSize = size === 'sm' ? 'xs' : size === 'lg' ? 'md' : 'sm';
  const normalized = (status || '').toUpperCase();

  if (normalized.includes('ZERADO')) {
    return (
      <span
        className={`inline-flex items-center rounded-almox-sm hazard-stripes text-white font-mono font-bold border-almox-tinta uppercase tracking-wider shadow-sm ${sizeClasses}`}
        title="Estoque zerado! Reposição emergencial requerida."
      >
        <Icon name="warning-octagon" size={iconSize} className="text-almox-sinal" />
        <span>ZERADO</span>
      </span>
    );
  }

  if (normalized.includes('CRÍTICO') || normalized.includes('CRITICO')) {
    return (
      <span
        className={`inline-flex items-center rounded-almox-sm bg-[#D13B2E]/10 text-almox-critico font-mono font-bold border-almox-critico uppercase tracking-wider ${sizeClasses}`}
        title="Estoque crítico (saldo menor ou igual à metade do mínimo)"
      >
        <Icon name="warning" size={iconSize} className="text-almox-critico" />
        <span>CRÍTICO</span>
      </span>
    );
  }

  if (normalized.includes('BAIXO')) {
    return (
      <span
        className={`inline-flex items-center rounded-almox-sm bg-[#E08A00]/10 text-almox-baixo font-mono font-bold border-almox-baixo uppercase tracking-wider ${sizeClasses}`}
        title="Estoque baixo (saldo menor ou igual ao mínimo)"
      >
        <Icon name="warning-circle" size={iconSize} className="text-almox-baixo" />
        <span>BAIXO</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-almox-sm bg-[#2F7D4F]/10 text-almox-ok font-mono font-bold border-almox-ok uppercase tracking-wider ${sizeClasses}`}
      title="Estoque regular (acima do mínimo)"
    >
      <Icon name="check-circle" size={iconSize} className="text-almox-ok" />
      <span>OK</span>
    </span>
  );
};

export const PurchaseStatusBadge: React.FC<{ status: PurchaseStatus; size?: 'sm' | 'md' }> = ({
  status,
  size = 'md',
}) => {
  const sizeClasses = size === 'sm' ? 'text-[10px] px-1.5 py-0.5' : 'text-xs px-2.5 py-0.5';

  const config: Record<PurchaseStatus, { border: string; text: string; bg: string; icon: 'clock' | 'cart' | 'check-circle' | 'close' | 'file' }> = {
    Rascunho: {
      border: 'border-almox-linha',
      text: 'text-almox-aco',
      bg: 'bg-almox-papel-3',
      icon: 'file',
    },
    Enviada: {
      border: 'border-almox-saida',
      text: 'text-almox-saida',
      bg: 'bg-[#3F5E8C]/10',
      icon: 'clock',
    },
    Aprovada: {
      border: 'border-almox-sinal',
      text: 'text-almox-tinta',
      bg: 'bg-almox-sinal/30',
      icon: 'check-circle',
    },
    Comprada: {
      border: 'border-almox-tinta',
      text: 'text-almox-tinta',
      bg: 'bg-almox-papel-2',
      icon: 'cart',
    },
    Recebida: {
      border: 'border-almox-ok',
      text: 'text-almox-ok',
      bg: 'bg-[#2F7D4F]/15',
      icon: 'check-circle',
    },
    Cancelada: {
      border: 'border-almox-critico',
      text: 'text-almox-critico',
      bg: 'bg-[#D13B2E]/10',
      icon: 'close',
    },
  };

  const current = config[status] || config.Rascunho;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono font-bold uppercase tracking-wider rounded-almox-sm border-2 ${current.border} ${current.text} ${current.bg} ${sizeClasses} select-none`}
    >
      <Icon name={current.icon} size="xs" />
      <span>{status}</span>
    </span>
  );
};

export const PurchasePriorityBadge: React.FC<{ priority: PurchasePriority }> = ({ priority }) => {
  switch (priority) {
    case 'Urgente':
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 bg-almox-critico text-white border border-almox-tinta rounded-almox-sm">
          <Icon name="warning" size="xs" />
          <span>URGENTE</span>
        </span>
      );
    case 'Normal':
      return (
        <span className="inline-flex items-center text-[10px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 bg-almox-papel-3 text-almox-tinta border border-almox-linha rounded-almox-sm">
          NORMAL
        </span>
      );
    case 'Baixa':
      return (
        <span className="inline-flex items-center text-[10px] font-mono text-almox-aco uppercase tracking-wider px-2 py-0.5 border border-almox-linha rounded-almox-sm">
          BAIXA
        </span>
      );
  }
};

export { PurchasePriorityBadge as PriorityBadge };
