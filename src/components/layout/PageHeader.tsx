import React from 'react';

interface PageHeaderProps {
  title: string;
  contextLine?: string;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  contextLine,
  actions,
  className = '',
}) => {
  // Data local por extenso em português
  const currentDateFormatted = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className={`border-b-2 border-almox-tinta pb-4 sm:pb-6 mb-6 select-none ${className}`}>
      {/* Topo do Cabeçalho: Data por extenso em mono e contexto */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1">
        <span className="font-mono text-xs uppercase tracking-widest text-almox-aco font-semibold">
          {currentDateFormatted}
        </span>
        {contextLine && (
          <span className="font-mono text-xs text-almox-tinta font-bold bg-almox-papel-3 px-2 py-0.5 border border-almox-linha rounded-almox-sm self-start sm:self-auto">
            {contextLine}
          </span>
        )}
      </div>

      {/* Linha Principal: Título Grande de Cartaz + Ações à Direita */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mt-2">
        <h1 className="font-condensed font-black text-4xl sm:text-5xl lg:text-6xl text-almox-tinta uppercase tracking-tight leading-none">
          {title}
        </h1>

        {actions && (
          <div className="flex items-center flex-wrap gap-2.5 self-start lg:self-end">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
};
