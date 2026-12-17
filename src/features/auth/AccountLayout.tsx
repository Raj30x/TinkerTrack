import { useEffect, useState, type ReactNode } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { AuthBackdrop } from '@/components/layout/AuthShell';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import board from '@/features/landing/board-poster.png';

const paths = {
  Student: '/register/student',
  Faculty: '/request-access/faculty',
  'Lab Assistant': '/request-access/lab-assistant',
};

interface LayoutProps {
  active?: string;
  links?: Record<string, string>;
  title: string;
  description: ReactNode;
  children: ReactNode;
  login?: string;
}

export function AccountLayout({ active, links = paths, title, description, children, login }: LayoutProps) {
  useEffect(() => {
    const previous = document.title;
    document.title = title + ' | TinkerTrack';
    return () => { document.title = previous; };
  }, [title]);

  return (
    <div className="grid min-h-[100dvh] bg-card text-foreground lg:grid-cols-[minmax(340px,39%)_1fr]">
      <aside className="relative isolate flex flex-col overflow-hidden bg-[#10183d] px-5 py-4 text-white lg:px-[4vw] lg:py-10">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_56%,#3946ac,transparent_65%)]" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-20 [background-image:radial-gradient(#adbaff_1px,transparent_1px)] [background-size:20px_20px] [mask-image:linear-gradient(transparent,black_35%,black_70%,transparent)]" />
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight">
            <img src="/favicon.svg" width="35" height="35" alt="" className="rounded-lg bg-white p-1" />
            TinkerTrack
          </Link>
          <ThemeToggle className="!h-10 !w-10 rounded-full border border-white/25 !text-white hover:!bg-white/10 lg:absolute lg:right-8 lg:top-10" />
        </div>
        <div className="hidden flex-1 flex-col justify-center py-8 lg:flex">
          <p className="mb-4 flex items-center gap-3 text-sm font-medium text-indigo-100">
            <span className="h-px w-7 bg-indigo-300" /> Open to all departments
          </p>
          <h2 className="max-w-sm font-display text-[clamp(1.75rem,2.6vw,2.6rem)] font-semibold leading-[1.15] tracking-tight">
            AICTE IDEA Lab
          </h2>
          <img src={board} alt="" className="mx-auto mt-6 h-[clamp(210px,38vh,390px)] w-full object-contain drop-shadow-2xl" />
        </div>
        <div className="hidden border-t border-white/20 pt-5 text-sm leading-6 lg:block">
          <p className="font-semibold">PES’s Modern College of Engineering</p>
          <p className="text-indigo-200">Shivajinagar, Pune</p>
        </div>
      </aside>
      <main className="relative isolate flex min-w-0 flex-col justify-center overflow-hidden bg-slate-100 px-3 py-6 dark:bg-slate-950 sm:px-8 sm:py-10">
        <AuthBackdrop />
        <div className="relative mx-auto w-full max-w-[640px] rounded-2xl border border-white/50 bg-card/95 px-5 py-7 shadow-xl backdrop-blur-md dark:border-white/10 sm:p-10">
          {active && (
            <nav aria-label="Account type" className={'mb-7 grid gap-1 rounded-xl bg-muted p-1 ' +
              (Object.keys(links).length === 4 ? 'grid-cols-2 sm:grid-cols-[1fr_1fr_1.35fr_1.4fr]' : 'grid-cols-[1fr_1fr_1.35fr]')}>
              {Object.entries(links).map(([name, to]) => (
                <Link key={name} to={to} aria-current={name === active ? 'page' : undefined}
                  className="flex min-h-11 items-center justify-center rounded-lg px-1 text-center text-[13px] font-semibold text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:text-indigo-700 aria-[current=page]:shadow-sm dark:aria-[current=page]:text-indigo-200 sm:text-sm">
                  {name}
                </Link>
              ))}
            </nav>
          )}
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
          <p className="mb-6 mt-2 text-sm leading-6 text-muted-foreground [overflow-wrap:anywhere]">{description}</p>
          {children}
          {login && (
            <p className="mt-6 border-t pt-5 text-center text-sm text-muted-foreground">
              Already have an account?{' '}
              <Link className="font-semibold text-indigo-700 hover:underline dark:text-indigo-300" to={login}>Sign in</Link>
            </p>
          )}
          <p className="mt-8 text-center text-xs leading-5 text-muted-foreground lg:hidden">
            AICTE IDEA Lab · PES’s Modern College of Engineering, Pune
          </p>
        </div>
      </main>
    </div>
  );
}

interface FieldProps {
  field: UseFormRegisterReturn;
  label: string;
  error?: string;
  type?: 'text' | 'email' | 'password';
  autoComplete?: string;
  optional?: boolean;
  hintId?: string;
  labelAction?: ReactNode;
}

export function AccountField({ field, label, error, type = 'text', autoComplete, optional, hintId, labelAction }: FieldProps) {
  const [visible, setVisible] = useState(false);
  const id = field.name;
  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-medium">
          {label}{optional && <span className="ml-1 text-xs font-normal text-muted-foreground">(optional)</span>}
        </label>
        {labelAction}
      </div>
      <div className="relative">
        <Input {...field} id={id} type={visible ? 'text' : type} required={!optional}
          autoComplete={autoComplete} aria-invalid={!!error}
          aria-describedby={error ? id + '-error' : hintId}
          className={'h-11 rounded-lg border-slate-400 bg-transparent text-base shadow-none dark:border-slate-500 dark:focus-visible:border-indigo-400 aria-[invalid=true]:border-red-500 sm:text-sm ' + (type === 'password' ? 'pr-12' : '')} />
        {type === 'password' && (
          <button type="button" aria-pressed={visible} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
            aria-label={(visible ? 'Hide ' : 'Show ') + (id === 'confirmPassword' ? 'repeated password' : 'password')}
            onClick={() => setVisible(!visible)}>
            {visible ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        )}
      </div>
      {error && <p id={id + '-error'} className="text-[13px] text-red-700 dark:text-red-300">{error}</p>}
    </div>
  );
}

export function AccountSubmit({ busy, error, children, busyLabel = 'Submitting…' }: { busy: boolean; error: ReactNode; busyLabel?: string; children: ReactNode }) {
  return (
    <>
      {error && <p role="alert" className="rounded-lg bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
      <Button type="submit" disabled={busy} className="h-12 w-full gap-2 rounded-lg font-semibold dark:bg-indigo-600 dark:hover:bg-indigo-700">
        {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> {busyLabel}</> : <>{children} <ArrowRight size={17} /></>}
      </Button>
    </>
  );
}
