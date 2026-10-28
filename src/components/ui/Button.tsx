import React from 'react';
import { Icon, IconName } from '../common/Icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost' | 'tinta' | 'success';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  icon?: IconName | React.ComponentType<{ className?: string; size?: number | string }>;
  iconPosition?: 'left' | 'right';
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'left',
  isLoading = false,
  className = '',
  disabled,
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center justify-center font-condensed font-bold uppercase tracking-wider transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-almox-sinal focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none disabled:transform-none disabled:shadow-none select-none rounded-almox';

  const sizeStyles = {
    xs: 'px-2 py-0.5 text-xs gap-1 border',
    sm: 'px-3 py-1 text-xs gap-1.5 border',
    md: 'px-4 py-2 text-sm gap-2 border',
    lg: 'px-6 py-2.5 text-base gap-2.5 border-2',
  }[size];

  const variantStyles = {
    primary:
      'bg-almox-sinal text-almox-tinta border-almox-tinta shadow-hard hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-hard-lg active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_var(--almox-tinta)]',
    secondary:
      'bg-almox-papel-2 text-almox-tinta border-almox-tinta shadow-hard-sm hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-hard active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_var(--almox-tinta)]',
    outline:
      'bg-transparent text-almox-tinta border-almox-linha hover:border-almox-tinta hover:bg-almox-papel-3',
    danger:
      'bg-almox-critico text-white border-almox-tinta shadow-hard hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-hard-lg active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_var(--almox-tinta)]',
    ghost:
      'bg-transparent text-almox-tinta border-transparent hover:bg-almox-papel-3',
    tinta:
      'bg-almox-tinta text-almox-papel border-almox-tinta shadow-hard-sm hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-hard active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_var(--almox-tinta)]',
    success:
      'bg-almox-ok text-white border-almox-tinta shadow-hard hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-hard-lg active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_var(--almox-tinta)]',
  }[variant];

  const renderIcon = () => {
    if (!icon) return null;
    const iconSize = size === 'xs' ? 'xs' : size === 'lg' ? 'md' : 'sm';
    if (typeof icon === 'string') {
      return <Icon name={icon as IconName} size={iconSize} />;
    }
    const CustomIcon = icon;
    const px = size === 'xs' ? 12 : size === 'lg' ? 20 : 16;
    return <CustomIcon size={px} className="inline-block flex-shrink-0" />;
  };

  return (
    <button
      className={`${baseStyles} ${sizeStyles} ${variantStyles} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : (
        <>
          {icon && iconPosition === 'left' && renderIcon()}
          {children}
          {icon && iconPosition === 'right' && renderIcon()}
        </>
      )}
    </button>
  );
};
