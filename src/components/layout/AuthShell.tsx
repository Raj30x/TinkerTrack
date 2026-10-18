import React, { useEffect, useState } from 'react';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { useTheme } from '@/features/theme';

/**
 * Institutional auth backdrop — faint, blurred lab slideshow.
 * Local images served from /public (copied to dist on build).
 * Place files at: public/images/auth/lab-1.webp ... lab-4.webp
 */
const SLIDES = [
  '/images/auth/lab-1.webp',
  '/images/auth/lab-2.webp',
  '/images/auth/lab-3.webp',
  '/images/auth/lab-4.webp',
];

interface AuthShellProps {
  children: React.ReactNode;
}

export const AuthShell: React.FC<AuthShellProps> = ({ children }) => {
  const [active, setActive] = useState(0);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  useEffect(() => {
    const id = window.setInterval(() => {
      setActive((prev) => (prev + 1) % SLIDES.length);
    }, 5200);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f0f3f8] px-4 py-10 dark:bg-[#0b1220]">
      {/* Theme toggle — top-right, always reachable on auth screens */}
      <div className="absolute right-3 top-3 z-20 sm:right-4 sm:top-4">
        <ThemeToggle variant="auth" />
      </div>
      {/* Slideshow backdrop — visible blurred lab images */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {SLIDES.map((src, i) => (
          <img
            key={src}
            src={src}
            alt=""
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-&lsqb;1400ms&rsqb; ease-in-out"
            style={{
              opacity: i === active ? 0.72 : 0,
              filter: 'blur(8px) saturate(1) brightness(1.03)',
              transform: 'scale(1.04)',
            }}
            loading={i === 0 ? 'eager' : 'lazy'}
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; console.error('AuthShell image failed to load:', src); }}
          />
        ))}
        {/* Light overlay — more image visible, card still legible */}
        <div className="absolute inset-0 bg-gradient-to-br from-white/30 via-[#f0f3f8]/20 to-slate-200/15 dark:from-[#0b1220]/60 dark:via-[#0f1a33]/45 dark:to-[#0b1220]/55" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_800px_500px_at_50%_-10%,hsl(var(--primary)/0.06),transparent_60%)]" />
        {/* Fine grain — very subtle */}
        <div className="absolute inset-0 opacity-[0.02] mix-blend-multiply" style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.4'/%3E%3C/svg%3E")`,
        }} />
      </div>

      {/* Centered content — card container */}
      <div className="relative z-10 w-full max-w-[440px]">
        {children}
        <p
          className={`mt-6 text-center font-display text-[12px] font-extrabold tracking-widest ${isDark ? 'text-white' : 'text-slate-900'}`}
          style={
            isDark
              ? { textShadow: '0 1px 10px rgba(0,0,0,0.55), 0 0 28px rgba(0,0,0,0.35)' }
              : { textShadow: '0 1px 0 rgba(255,255,255,0.95), 0 2px 12px rgba(255,255,255,0.9), 0 0 30px rgba(255,255,255,0.6)' }
          }
        >
          PES Modern College of Engineering, Shivajinagar, Pune-411005
        </p>
      </div>

      {/* Slide indicators (very subtle) */}
      <div className="pointer-events-none absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 gap-1.5">
        {SLIDES.map((_, i) => (
          <span
            key={i}
            className="h-1 rounded-full transition-all duration-500"
            style={{
              width: i === active ? 18 : 6,
              background: i === active ? 'hsl(var(--primary) / 0.55)' : 'hsl(var(--muted-foreground) / 0.18)',
            }}
          />
        ))}
      </div>
    </div>
  );
};

export default AuthShell;
