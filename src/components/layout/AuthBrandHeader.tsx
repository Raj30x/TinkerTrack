import React from 'react';
import { FlaskConical } from 'lucide-react';
import { useTheme } from '@/features/theme';

interface AuthBrandHeaderProps {
  subtitle: string;
}

/**
 * Bold institutional brand header used on all auth screens.
 * No pill/background behind text — high-contrast type with theme-aware
 * text-shadow so it stays legible over the blurred lab photo in both
 * light and dark mode. Uses Outfit (font-display) for the wordmark.
 */
export const AuthBrandHeader: React.FC<AuthBrandHeaderProps> = ({ subtitle }) => {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <div className="mb-6 flex flex-col items-center text-center">
      <div className="flex h-[52px] w-[52px] items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg ring-1 ring-primary/20">
        <FlaskConical className="h-6 w-6" />
      </div>
      <h1
        className={`mt-3 font-display text-[26px] font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}
        style={
          isDark
            ? { textShadow: '0 2px 18px rgba(0,0,0,0.65), 0 0 36px rgba(0,0,0,0.45)' }
            : { textShadow: '0 1px 0 rgba(255,255,255,1), 0 8px 24px rgba(255,255,255,0.9)' }
        }
      >
        TinkerTrack
      </h1>
      <p
        className={`font-display text-[11px] font-bold tracking-[0.22em] ${isDark ? 'text-slate-200' : 'text-slate-800'}`}
        style={
          isDark
            ? { textShadow: '0 1px 14px rgba(0,0,0,0.6)' }
            : { textShadow: '0 1px 0 rgba(255,255,255,0.95), 0 4px 16px rgba(255,255,255,0.85)' }
        }
      >
        {subtitle}
      </p>
    </div>
  );
};

export default AuthBrandHeader;
