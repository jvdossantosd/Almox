import React from 'react';
import { cn } from '../../lib/utils';
import { Icon, IconName } from '../common/Icon';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  icon?: IconName | React.ComponentType<{ className?: string }>;
  suffix?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, helperText, error, icon, suffix, id, required, ...props }, ref) => {
    const inputId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

    const renderIcon = () => {
      if (!icon) return null;
      if (typeof icon === 'string') {
        return <Icon name={icon as IconName} size="sm" className="text-almox-aco" />;
      }
      const CustomIcon = icon;
      return <CustomIcon className="h-4 w-4 text-almox-aco" />;
    };

    return (
      <div className="w-full">
        {label && (
          <label htmlFor={inputId} className="block font-condensed uppercase tracking-wider text-xs font-bold text-almox-tinta mb-1 select-none">
            {label}
            {required && <span className="text-almox-critico ml-0.5">*</span>}
          </label>
        )}
        <div className="relative">
          {icon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              {renderIcon()}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            required={required}
            className={cn(
              'block w-full rounded-almox border text-sm transition-colors duration-150',
              'placeholder:text-almox-aco/60 text-almox-tinta bg-almox-papel-2',
              'focus:outline-none focus:ring-2 focus:ring-almox-sinal focus:border-almox-tinta',
              'disabled:bg-almox-papel-3 disabled:text-almox-aco disabled:border-almox-linha disabled:cursor-not-allowed',
              icon ? 'pl-9' : 'pl-3',
              suffix ? 'pr-10' : 'pr-3',
              'py-2 border-almox-linha hover:border-almox-tinta',
              error
                ? 'border-almox-critico focus:border-almox-critico focus:ring-almox-critico/40'
                : '',
              className
            )}
            {...props}
          />
          {suffix && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-xs font-mono text-almox-aco">
              {suffix}
            </div>
          )}
        </div>
        {error && <p className="mt-1 text-xs font-mono text-almox-critico">{error}</p>}
        {helperText && !error && <p className="mt-1 text-xs text-almox-aco">{helperText}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
