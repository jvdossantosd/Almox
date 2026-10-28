import React from 'react';
import { cn } from '../../lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'zerado' | 'sinal' | 'neutral' | 'purple' | 'saida';
  size?: 'xs' | 'sm' | 'md';
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  size = 'sm',
  dot = false,
  className,
  ...props
}) => {
  const variants = {
    default: 'bg-almox-papel-3 text-almox-tinta border-almox-tinta/40',
    purple: 'bg-almox-papel-3 text-almox-tinta border-almox-tinta/40',
    neutral: 'bg-almox-papel-3 text-almox-aco border-almox-linha',
    success: 'bg-[#2F7D4F]/10 text-[#2F7D4F] border-[#2F7D4F]',
    saida: 'bg-[#3F5E8C]/10 text-[#3F5E8C] border-[#3F5E8C]',
    warning: 'bg-[#E08A00]/10 text-[#B87000] border-[#E08A00]',
    danger: 'bg-[#D13B2E]/10 text-[#D13B2E] border-[#D13B2E]',
    info: 'bg-[#3F5E8C]/10 text-[#3F5E8C] border-[#3F5E8C]',
    sinal: 'bg-almox-sinal text-almox-tinta border-almox-tinta font-bold',
    zerado: 'hazard-stripes text-white border-almox-tinta font-bold shadow-sm',
  };

  const dotColors = {
    default: 'bg-almox-tinta',
    purple: 'bg-almox-tinta',
    neutral: 'bg-almox-aco',
    success: 'bg-[#2F7D4F]',
    saida: 'bg-[#3F5E8C]',
    warning: 'bg-[#E08A00]',
    danger: 'bg-[#D13B2E]',
    info: 'bg-[#3F5E8C]',
    sinal: 'bg-almox-tinta',
    zerado: 'bg-almox-sinal',
  };

  const sizes = {
    xs: 'text-[10px] px-1.5 py-0.2 font-mono uppercase tracking-wider',
    sm: 'text-xs px-2 py-0.5 font-mono uppercase tracking-wider',
    md: 'text-sm px-2.5 py-1 font-mono uppercase tracking-wider',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 font-mono border rounded-[2px] transition-colors',
        variants[variant] || variants.default,
        sizes[size],
        className
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn(
            'w-1.5 h-1.5 rounded-full shrink-0',
            dotColors[variant] || dotColors.default
          )}
        />
      )}
      {children}
    </span>
  );
};
