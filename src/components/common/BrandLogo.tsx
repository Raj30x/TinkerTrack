import React from 'react';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  imgClassName?: string;
  withText?: boolean;
  textClassName?: string;
  subtitle?: string;
  subtitleClassName?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  className,
  imgClassName,
  withText = false,
  textClassName,
  subtitle,
  subtitleClassName,
}) => {
  const sizeMap = {
    sm: 'h-7 w-7 p-0.5 rounded-lg',
    md: 'h-9 w-9 p-1 rounded-xl',
    lg: 'h-11 w-11 p-1.5 rounded-xl',
    xl: 'h-14 w-14 p-2 rounded-2xl',
  };

  return (
    <div className="flex items-center gap-3">
      <div
        className={cn(
          'relative flex shrink-0 items-center justify-center overflow-hidden bg-white/10 ring-1 ring-white/20 backdrop-blur-sm shadow-md',
          sizeMap[size],
          className
        )}
      >
        <img
          src="/favicon.svg"
          alt="TinkerTrack Logo"
          className={cn('h-full w-full object-contain', imgClassName)}
        />
      </div>
      {withText && (
        <div>
          <p className={cn('font-display font-bold tracking-tight leading-none text-foreground', textClassName)}>
            TinkerTrack
          </p>
          {subtitle && (
            <p className={cn('text-[11px] font-medium text-muted-foreground mt-1', subtitleClassName)}>
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default BrandLogo;

