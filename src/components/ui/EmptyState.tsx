import React from 'react';
import { cn } from '../../lib/utils';
import { Button } from './Button';
import { Icon, IconName } from '../common/Icon';

export interface EmptyStateProps {
  icon?: IconName;
  illustration?: 'shelf' | 'box' | 'search';
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  illustration = 'shelf',
  title,
  description,
  actionLabel,
  onAction,
  className,
}) => {
  // Ilustrações técnicas em traço fino
  const renderIllustration = () => {
    if (icon) {
      return (
        <div className="w-14 h-14 border-2 border-almox-tinta bg-almox-papel-3 rounded-almox flex items-center justify-center text-almox-tinta mb-4 shadow-hard-sm">
          <Icon name={icon} size="lg" />
        </div>
      );
    }

    if (illustration === 'shelf') {
      return (
        <svg
          width="80"
          height="64"
          viewBox="0 0 80 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="mb-4 text-almox-tinta"
        >
          {/* Prateleira vazia com furos e vigas industriais */}
          <line x1="8" y1="8" x2="8" y2="56" stroke="currentColor" strokeWidth="2.5" />
          <line x1="72" y1="8" x2="72" y2="56" stroke="currentColor" strokeWidth="2.5" />
          <line x1="8" y1="28" x2="72" y2="28" stroke="currentColor" strokeWidth="3" />
          <line x1="8" y1="52" x2="72" y2="52" stroke="currentColor" strokeWidth="3" />
          {/* Furos de regulagem nas colunas */}
          <circle cx="8" cy="18" r="1.5" fill="var(--almox-papel)" stroke="currentColor" />
          <circle cx="8" cy="38" r="1.5" fill="var(--almox-papel)" stroke="currentColor" />
          <circle cx="72" cy="18" r="1.5" fill="var(--almox-papel)" stroke="currentColor" />
          <circle cx="72" cy="38" r="1.5" fill="var(--almox-papel)" stroke="currentColor" />
          {/* Linha pontilhada indicando ausência de itens */}
          <line x1="20" y1="22" x2="60" y2="22" stroke="var(--almox-aco)" strokeWidth="1.5" strokeDasharray="3 3" />
        </svg>
      );
    }

    if (illustration === 'box') {
      return (
        <svg
          width="72"
          height="64"
          viewBox="0 0 72 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="mb-4 text-almox-tinta"
        >
          <path d="M12 24L36 10L60 24V48L36 60L12 48V24Z" stroke="currentColor" strokeWidth="2" fill="var(--almox-papel-2)" />
          <path d="M12 24L36 36L60 24" stroke="currentColor" strokeWidth="2" />
          <path d="M36 36V60" stroke="currentColor" strokeWidth="2" />
          {/* Aba aberta da caixa */}
          <path d="M36 10L24 2" stroke="currentColor" strokeWidth="2" />
          <path d="M36 10L48 2" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
    }

    return (
      <div className="w-12 h-12 border-2 border-almox-tinta bg-almox-sinal rounded-almox flex items-center justify-center text-almox-tinta mb-4 shadow-hard-sm">
        <Icon name="search" size="md" />
      </div>
    );
  };

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center p-8 text-center bg-almox-papel-2 rounded-almox border-2 border-dashed border-almox-linha select-none',
        className
      )}
    >
      {renderIllustration()}
      <h4 className="font-condensed font-bold text-lg uppercase tracking-wider text-almox-tinta mb-1">
        {title}
      </h4>
      {description && (
        <p className="text-xs text-almox-aco max-w-sm mb-4 font-sans leading-relaxed">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <Button variant="primary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
