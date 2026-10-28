import React from 'react';
import { cn } from '../../lib/utils';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  bordered?: boolean;
  hardShadow?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  bordered = true,
  hardShadow = false,
  className,
  ...props
}) => {
  return (
    <div
      className={cn(
        'bg-almox-papel-2 rounded-almox text-almox-tinta transition-all duration-150',
        bordered ? 'border border-almox-linha' : '',
        hardShadow ? 'border-2 border-almox-tinta shadow-hard' : '',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className,
  ...props
}) => {
  return (
    <div
      className={cn('px-4 py-3 border-b border-almox-linha flex items-center justify-between gap-3', className)}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  children,
  className,
  ...props
}) => {
  return (
    <h3
      className={cn('font-condensed font-bold text-base sm:text-lg uppercase tracking-wider text-almox-tinta', className)}
      {...props}
    >
      {children}
    </h3>
  );
};

export const CardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className,
  ...props
}) => {
  return (
    <div className={cn('p-4', className)} {...props}>
      {children}
    </div>
  );
};

export const CardFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className,
  ...props
}) => {
  return (
    <div
      className={cn('px-4 py-3 border-t border-almox-linha bg-almox-papel-3/40 flex items-center justify-between gap-3 rounded-b-almox', className)}
      {...props}
    >
      {children}
    </div>
  );
};
