import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface MetricCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  trend?: {
    value: string;
    isPositive?: boolean;
  };
  highlight?: 'default' | 'warning' | 'danger' | 'success';
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  description,
  icon: Icon,
  trend,
  highlight = 'default',
}) => {
  const highlightStyles = {
    default: 'border-border',
    warning: 'border-amber-300 dark:border-amber-800/60',
    danger: 'border-rose-300 dark:border-rose-800/60',
    success: 'border-emerald-300 dark:border-emerald-800/60',
  };

  const iconStyles = {
    default: 'text-primary bg-primary/10',
    warning: 'text-amber-600 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-400',
    danger: 'text-rose-600 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-400',
    success: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-400',
  };

  return (
    <Card className={cn('transition-all hover:shadow-sm', highlightStyles[highlight])}>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {title}
          </p>
          <div className={cn('rounded-md p-2', iconStyles[highlight])}>
            <Icon className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <div className="text-2xl font-bold tracking-tight text-foreground">{value}</div>
          {trend && (
            <span
              className={cn(
                'text-xs font-medium',
                trend.isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              )}
            >
              {trend.value}
            </span>
          )}
        </div>
        {description && (
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        )}
      </CardContent>
    </Card>
  );
};
