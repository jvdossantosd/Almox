import React from 'react';
import { cn } from '../../lib/utils';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
  options?: SelectOption[];
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, helperText, error, options, children, id, required, ...props }, ref) => {
    const selectId = id || (label ? `select-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

    return (
      <div className="w-full">
        {label && (
          <label htmlFor={selectId} className="block font-condensed uppercase tracking-wider text-xs font-bold text-almox-tinta mb-1 select-none">
            {label}
            {required && <span className="text-almox-critico ml-0.5">*</span>}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          required={required}
          className={cn(
            'block w-full rounded-almox border text-sm transition-colors py-2 px-3',
            'text-almox-tinta bg-almox-papel-2 border-almox-linha hover:border-almox-tinta',
            'focus:outline-none focus:ring-2 focus:ring-almox-sinal focus:border-almox-tinta',
            'disabled:bg-almox-papel-3 disabled:text-almox-aco disabled:border-almox-linha disabled:cursor-not-allowed',
            error ? 'border-almox-critico focus:border-almox-critico focus:ring-almox-critico/40' : '',
            className
          )}
          {...props}
        >
          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value} disabled={opt.disabled} className="bg-almox-papel-2 text-almox-tinta">
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        {error && <p className="mt-1 text-xs font-mono text-almox-critico">{error}</p>}
        {helperText && !error && <p className="mt-1 text-xs text-almox-aco">{helperText}</p>}
      </div>
    );
  }
);

Select.displayName = 'Select';
