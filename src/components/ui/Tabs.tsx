import React from 'react';
import { cn } from '../../lib/utils';
import { Icon, IconName } from '../common/Icon';

export interface TabItem {
  id: string;
  label: string;
  count?: number;
  icon?: IconName | React.ComponentType<{ className?: string }>;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({ tabs, activeTab, onChange, className }) => {
  return (
    <div className={cn('border-b-2 border-almox-linha', className)}>
      <nav className="-mb-[2px] flex space-x-2 overflow-x-auto select-none" aria-label="Abas">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;

          const renderIcon = () => {
            if (!tab.icon) return null;
            if (typeof tab.icon === 'string') {
              return <Icon name={tab.icon as IconName} size="sm" className={isActive ? 'text-almox-tinta' : 'text-almox-aco'} />;
            }
            const CustomIcon = tab.icon;
            return <CustomIcon className={cn('w-4 h-4', isActive ? 'text-almox-tinta' : 'text-almox-aco')} />;
          };

          return (
            <button
              key={tab.id}
              onClick={() => onChange(tab.id)}
              className={cn(
                'whitespace-nowrap py-2.5 px-4 border-b-3 font-condensed uppercase text-sm tracking-wider transition-all duration-150 flex items-center gap-2',
                isActive
                  ? 'border-almox-sinal text-almox-tinta font-bold bg-almox-papel-2 shadow-sm rounded-t-almox'
                  : 'border-transparent text-almox-aco hover:text-almox-tinta hover:bg-almox-papel-3/50'
              )}
              aria-current={isActive ? 'page' : undefined}
            >
              {renderIcon()}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={cn(
                    'ml-1 font-mono text-[10px] px-1.5 py-0.2 rounded-[1px] border',
                    isActive
                      ? 'bg-almox-sinal text-almox-tinta border-almox-tinta font-bold'
                      : 'bg-almox-papel-3 text-almox-aco border-almox-linha'
                  )}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
