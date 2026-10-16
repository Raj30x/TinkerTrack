import React from 'react';
import { Link } from 'react-router-dom';
import {
  FlaskConical,
  GraduationCap,
  School,
  Wrench,
  ShieldAlert,
  ArrowRight,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export const AuthLandingPage: React.FC = () => {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-4xl space-y-8">
        {/* Institutional Branding Header */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
            <FlaskConical className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            TinkerTrack Laboratory Portals
          </h1>
          <p className="mt-2 text-sm text-muted-foreground font-mono">
            College Electronics Laboratory Inventory & Component Tracking System
          </p>
          <p className="mt-2 max-w-xl text-xs text-muted-foreground leading-relaxed">
            Select your institutional role to access authorized laboratory workflows. Access privileges and data views are strictly governed by PostgreSQL Row Level Security.
          </p>
        </div>

        {/* 4 Portal Cards Grid */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* 1. Student Portal */}
          <Card className="border-border bg-card shadow-sm hover:border-primary/40 transition-colors flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <Badge variant="outline" className="text-[10px] uppercase font-mono">
                  Student Tier
                </Badge>
              </div>
              <CardTitle className="text-lg font-semibold text-foreground mt-3">
                Student Portal
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Browse active laboratory stock, reserve electronic components for coursework, and track borrowing deadlines.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2 space-y-3">
              <Button asChild className="w-full text-xs font-medium">
                <Link to="/login/student">
                  Student Sign In
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <div className="text-center">
                <Link
                  to="/register/student"
                  className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  New Student? Register Account
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* 2. Faculty Portal */}
          <Card className="border-border bg-card shadow-sm hover:border-blue-500/40 transition-colors flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  <School className="h-5 w-5" />
                </div>
                <Badge variant="secondary" className="text-[10px] uppercase font-mono">
                  Academic Tier
                </Badge>
              </div>
              <CardTitle className="text-lg font-semibold text-foreground mt-3">
                Faculty Portal
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Request component kits for academic courses, reserve specialized hardware for capstone projects, and supervise lab activities.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2 space-y-3">
              <Button asChild variant="outline" className="w-full text-xs font-medium border-blue-500/30 hover:bg-blue-500/10">
                <Link to="/login/faculty">
                  Faculty Sign In
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <div className="text-center">
                <Link
                  to="/request-access/faculty"
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium"
                >
                  Need Faculty Access? Request Access
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* 3. Lab Assistant Portal */}
          <Card className="border-border bg-card shadow-sm hover:border-amber-500/40 transition-colors flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <Wrench className="h-5 w-5" />
                </div>
                <Badge variant="secondary" className="text-[10px] uppercase font-mono">
                  Staff Tier
                </Badge>
              </div>
              <CardTitle className="text-lg font-semibold text-foreground mt-3">
                Lab Assistant Portal
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Record received component stock, conduct inventory cycle counts, process hardware checkouts, and verify returned equipment.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2 space-y-3">
              <Button asChild variant="outline" className="w-full text-xs font-medium border-amber-500/30 hover:bg-amber-500/10">
                <Link to="/login/lab-assistant">
                  Assistant Sign In
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <div className="text-center">
                <Link
                  to="/request-access/lab-assistant"
                  className="text-xs text-amber-600 dark:text-amber-400 hover:underline font-medium"
                >
                  Assigned as Assistant? Request Access
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* 4. Administrator Portal */}
          <Card className="border-border bg-card shadow-sm hover:border-destructive/40 transition-colors flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <Badge variant="default" className="text-[10px] uppercase font-mono">
                  Admin Tier
                </Badge>
              </div>
              <CardTitle className="text-lg font-semibold text-foreground mt-3">
                Administrator Portal
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Manage laboratory accounts and user roles, govern component catalog specifications, and inspect system audit ledgers.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2 space-y-3">
              <Button asChild variant="default" className="w-full text-xs font-medium">
                <Link to="/login/admin">
                  Administrator Sign In
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <div className="text-center">
                <span className="text-[11px] text-muted-foreground">
                  Accounts provisioned by active lab administrators only
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Security & RLS Assurance Banner */}
        <div className="rounded-lg border border-border bg-muted/40 p-4 text-center space-y-1">
          <div className="flex items-center justify-center gap-2 text-xs font-semibold text-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Institutional Access Control Active
          </div>
          <p className="text-[11px] text-muted-foreground max-w-xl mx-auto">
            Logging in via any portal performs authoritative database-level role verification. Role mismatch attempts are halted immediately.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuthLandingPage;
