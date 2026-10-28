import React from 'react';

export type StampVariant =
  | 'entrada'
  | 'saida'
  | 'ajuste'
  | 'urgente'
  | 'ok'
  | 'aprovada'
  | 'cancelada'
  | 'rascunho'
  | 'tinta'
  | 'default'
  | 'success'
  | 'warning'
  | 'danger';

interface StampProps {
  label: string;
  variant?: StampVariant;
  rotated?: boolean;
  angle?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export const Stamp: React.FC<StampProps> = ({
  label,
  variant = 'tinta',
  rotated = true,
  angle,
  size = 'md',
  className = '',
}) => {
  const variantStyles: Record<string, { color: string; rotation: string }> = {
    entrada: { color: 'text-[#2F7D4F] border-[#2F7D4F]', rotation: '-rotate-2' },
    success: { color: 'text-[#2F7D4F] border-[#2F7D4F]', rotation: '-rotate-2' },
    saida: { color: 'text-[#3F5E8C] border-[#3F5E8C]', rotation: 'rotate-1' },
    ajuste: { color: 'text-[#E08A00] border-[#E08A00]', rotation: '-rotate-1' },
    warning: { color: 'text-[#E08A00] border-[#E08A00]', rotation: '-rotate-1' },
    urgente: { color: 'text-[#D13B2E] border-[#D13B2E]', rotation: '-rotate-3' },
    danger: { color: 'text-[#D13B2E] border-[#D13B2E]', rotation: '-rotate-3' },
    ok: { color: 'text-[#2F7D4F] border-[#2F7D4F]', rotation: 'rotate-1' },
    aprovada: { color: 'text-[#2F7D4F] border-[#2F7D4F]', rotation: '-rotate-2' },
    cancelada: { color: 'text-[#D13B2E] border-[#D13B2E]', rotation: 'rotate-2' },
    rascunho: { color: 'text-almox-aco border-almox-aco', rotation: '-rotate-1' },
    tinta: { color: 'text-almox-tinta border-almox-tinta', rotation: '-rotate-1' },
    default: { color: 'text-almox-tinta border-almox-tinta', rotation: '-rotate-1' },
  };

  const sizeStyles = {
    xs: 'text-[9px] px-1.5 py-0.2 border-[1.5px] tracking-wider',
    sm: 'text-[11px] px-2 py-0.5 border-2 tracking-widest',
    md: 'text-xs px-2.5 py-1 border-2 tracking-widest',
    lg: 'text-sm px-3.5 py-1.5 border-[2.5px] tracking-widest',
  }[size];

  const currentVariant = variantStyles[variant] || variantStyles.tinta;
  const rotationClass = angle !== undefined ? '' : rotated ? currentVariant.rotation : '';

  return (
    <div
      className={`inline-flex items-center justify-center font-mono font-bold uppercase select-none rounded-[1px] shadow-sm ${currentVariant.color} ${sizeStyles} ${rotationClass} ${className}`}
      style={{
        boxShadow: 'inset 0 0 0 1px currentColor',
        transform: angle !== undefined ? `rotate(${angle}deg)` : undefined,
      }}
    >
      {label}
    </div>
  );
};
