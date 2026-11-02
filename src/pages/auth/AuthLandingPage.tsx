import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  GraduationCap,
  School,
  Wrench,
  ShieldCheck,
  ArrowRight,
  UserPlus,
  Cpu,
  ClipboardList,
  BarChart3,
  Users,
  ChevronRight,
  Lock,
} from 'lucide-react';

// ── Role definitions ────────────────────────────────────────────────────────
const ROLES = [
  {
    key: 'student',
    label: 'Student',
    icon: GraduationCap,
    description: 'Browse available components, submit borrowing requests, and track your loan history.',
    loginTo: '/login/student',
    registerTo: '/register/student',
    registerLabel: 'Create a student account',
    color: 'from-blue-600 to-blue-700',
    lightColor: 'bg-blue-50 text-blue-700 ring-blue-200',
    borderActive: 'border-blue-500/60',
    accent: 'bg-blue-600',
    capabilities: ['Browse component catalog', 'Submit borrow requests', 'Track due dates', 'View loan history'],
  },
  {
    key: 'faculty',
    label: 'Faculty',
    icon: School,
    description: 'Reserve components for courses, supervise lab sessions, and access inventory reports.',
    loginTo: '/login/faculty',
    registerTo: '/request-access/faculty',
    registerLabel: 'Request faculty access',
    color: 'from-violet-600 to-violet-700',
    lightColor: 'bg-violet-50 text-violet-700 ring-violet-200',
    borderActive: 'border-violet-500/60',
    accent: 'bg-violet-600',
    capabilities: ['All student permissions', 'Access reports & analytics', 'Manage course reservations', 'View audit logs'],
  },
  {
    key: 'lab_assistant',
    label: 'Lab Assistant',
    icon: Wrench,
    description: 'Receive stock, process checkouts and returns, manage inventory, and approve requests.',
    loginTo: '/login/lab-assistant',
    registerTo: '/request-access/lab-assistant',
    registerLabel: 'Request lab access',
    color: 'from-amber-600 to-amber-700',
    lightColor: 'bg-amber-50 text-amber-700 ring-amber-200',
    borderActive: 'border-amber-500/60',
    accent: 'bg-amber-600',
    capabilities: ['Full inventory management', 'Approve & issue requests', 'Record returns', 'Stock adjustments'],
  },
  {
    key: 'admin',
    label: 'Administrator',
    icon: ShieldCheck,
    description: 'Manage user accounts and roles, maintain the component catalog, and review the system audit log.',
    loginTo: '/login/admin',
    registerTo: null,
    registerLabel: null,
    color: 'from-slate-700 to-slate-800',
    lightColor: 'bg-slate-100 text-slate-700 ring-slate-300',
    borderActive: 'border-slate-500/60',
    accent: 'bg-slate-700',
    capabilities: ['Full system access', 'User & role management', 'Access request queue', 'Immutable audit log'],
  },
] as const;

// ── Stat strip ──────────────────────────────────────────────────────────────
const STATS = [
  { icon: Cpu, value: '2,400+', label: 'components tracked' },
  { icon: ClipboardList, value: '18k+', label: 'loans processed' },
  { icon: BarChart3, value: '99.4%', label: 'stock accuracy' },
  { icon: Users, value: '4 roles', label: 'access levels' },
];

// ── Animation variants ──────────────────────────────────────────────────────
const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.1 } },
};
const item = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] } },
};

// ── Component ───────────────────────────────────────────────────────────────
export const AuthLandingPage: React.FC = () => {
  const [active, setActive] = useState<string | null>(null);

  const activeRole = ROLES.find((r) => r.key === active) ?? null;

  return (
    <div className="flex min-h-[100dvh] flex-col lg:flex-row">

      {/* ── LEFT PANEL — brand + stats ─────────────────────────────────── */}
      <div className="relative flex flex-col justify-between overflow-hidden bg-slate-950 px-8 py-10 text-white lg:w-[420px] lg:shrink-0 lg:px-10 lg:py-12">
        {/* Ambient blob */}
        <div className="pointer-events-none absolute -top-24 -left-20 h-80 w-80 rounded-full bg-blue-600/20 blur-[120px]" />
        <div className="pointer-events-none absolute bottom-0 right-0 h-60 w-60 rounded-full bg-violet-600/15 blur-[100px]" />

        <div className="relative z-10 space-y-8">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 p-1 ring-1 ring-white/20 backdrop-blur-sm shadow-lg overflow-hidden">
              <img src="/favicon.svg" alt="TinkerTrack Logo" className="h-full w-full object-contain" />
            </span>
            <div>
              <p className="text-lg font-bold tracking-tight text-white">TinkerTrack</p>
              <p className="font-mono text-[11px] text-slate-400">Electronics Lab System</p>
            </div>
          </div>

          {/* Heading */}
          <div className="space-y-3">
            <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-white lg:text-4xl">
              The lab inventory<br />
              <span className="text-blue-400">built for students</span><br />
              and staff.
            </h1>
            <p className="text-sm leading-relaxed text-slate-400">
              Request components, track loans, manage inventory,
              and audit every stock movement — all in one place.
            </p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-3">
            {STATS.map(({ icon: Icon, value, label }) => (
              <div key={label} className="rounded-xl border border-white/10 bg-white/5 p-3 backdrop-blur-sm">
                <Icon className="mb-2 h-4 w-4 text-slate-400" />
                <p className="font-mono text-xl font-bold text-white">{value}</p>
                <p className="text-[11px] text-slate-500">{label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom footer */}
        <div className="relative z-10 mt-8 border-t border-white/10 pt-6">
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-slate-500" />
            <p className="text-[11px] text-slate-500">
              Role-based access · PostgreSQL RLS · Immutable audit log
            </p>
          </div>
        </div>
      </div>

      {/* ── RIGHT PANEL — role selection ───────────────────────────────── */}
      <div className="flex flex-1 flex-col items-center justify-center bg-slate-50 px-5 py-10 sm:px-8 lg:py-0">
        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="w-full max-w-[620px] space-y-6"
        >
          {/* Heading */}
          <motion.div variants={item} className="space-y-1">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              Portal Selection
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Sign in to your workspace
            </h2>
            <p className="text-sm text-slate-500">
              Select your role below. Each portal enforces access at sign-in.
            </p>
          </motion.div>

          {/* Role cards */}
          <motion.div variants={item} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ROLES.map((role) => {
              const Icon = role.icon;
              const isActive = active === role.key;
              return (
                <motion.button
                  key={role.key}
                  type="button"
                  onClick={() => setActive(isActive ? null : role.key)}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  className={`group relative flex flex-col gap-3 rounded-2xl border-2 bg-white p-5 text-left shadow-sm transition-all duration-200 ${
                    isActive
                      ? `${role.borderActive} shadow-md`
                      : 'border-slate-200 hover:border-slate-300 hover:shadow-md'
                  }`}
                >
                  {/* Icon + label */}
                  <div className="flex items-center justify-between">
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${role.accent} text-white shadow-sm`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${role.lightColor}`}>
                      {role.label}
                    </span>
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-slate-900">{role.label} Portal</p>
                    <p className="mt-1 text-[12px] leading-relaxed text-slate-500">{role.description}</p>
                  </div>

                  <ChevronRight
                    className={`absolute right-4 top-5 h-4 w-4 text-slate-300 transition-transform duration-200 ${
                      isActive ? 'rotate-90 text-slate-600' : 'group-hover:translate-x-0.5'
                    }`}
                  />
                </motion.button>
              );
            })}
          </motion.div>

          {/* Expanded action panel */}
          <AnimatePresence mode="wait">
            {activeRole && (
              <motion.div
                key={activeRole.key}
                initial={{ opacity: 0, y: -8, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, y: -8, height: 0 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden"
              >
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                    {/* Capabilities */}
                    <div className="flex-1">
                      <p className="mb-2.5 text-[11px] font-bold uppercase tracking-widest text-slate-400">
                        Capabilities
                      </p>
                      <ul className="space-y-1.5">
                        {activeRole.capabilities.map((cap) => (
                          <li key={cap} className="flex items-center gap-2">
                            <span className={`h-1.5 w-1.5 rounded-full ${activeRole.accent}`} />
                            <span className="text-xs text-slate-700">{cap}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* CTA buttons */}
                    <div className="flex flex-col gap-2.5 sm:w-48">
                      <Link
                        to={activeRole.loginTo}
                        className={`flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r ${activeRole.color} px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 active:scale-[0.98]`}
                      >
                        Sign in
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                      {activeRole.registerTo && activeRole.registerLabel && (
                        <Link
                          to={activeRole.registerTo}
                          className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 active:scale-[0.98]"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          {activeRole.registerLabel}
                        </Link>
                      )}
                      {!activeRole.registerTo && (
                        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-2.5 text-center text-[11px] leading-relaxed text-slate-400">
                          Accounts created by existing administrators only
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Trust strip */}
          <motion.div variants={item} className="flex items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-3">
            <ShieldCheck className="h-4 w-4 shrink-0 text-slate-500" />
            <p className="text-[11px] text-slate-500">
              Access is enforced server-side. Signing into the wrong portal is blocked automatically.
            </p>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
};

export default AuthLandingPage;
