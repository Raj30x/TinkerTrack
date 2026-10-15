import React from 'react';
import { Link } from 'react-router-dom';
import {
  Cpu,
  ClipboardList,
  Users,
  FileBarChart,
  ShieldCheck,
  CheckCircle,
  Database,
  ArrowRight,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { isSupabaseConfigured } from '@/lib/supabase';

export const DashboardPage: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 pb-5 border-b border-border sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Electronics Lab Overview
            </h1>
            <Badge variant="outline" className="font-mono text-xs">
              Phase 1: Foundation
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            TinkerTrack institutional hardware management and component tracking platform.
          </p>
        </div>
      </div>

      {/* System Status Banner */}
      <Card className="border-border bg-card">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              <CardTitle className="text-base font-semibold">
                Foundation Architecture Active
              </CardTitle>
            </div>
            <Badge variant="success">All Checks Passing</Badge>
          </div>
          <CardDescription>
            The frontend skeleton, strict TypeScript environment, component design system, and database schema are ready.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="rounded-md border border-border bg-muted/30 p-3">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <CheckCircle className="h-3.5 w-3.5 text-emerald-600" />
                <span>Frontend Framework</span>
              </div>
              <p className="mt-1 text-muted-foreground font-mono">React 18 + Vite</p>
            </div>
            <div className="rounded-md border border-border bg-muted/30 p-3">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <CheckCircle className="h-3.5 w-3.5 text-emerald-600" />
                <span>Strict Typing</span>
              </div>
              <p className="mt-1 text-muted-foreground font-mono">TypeScript Strict Mode</p>
            </div>
            <div className="rounded-md border border-border bg-muted/30 p-3">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <CheckCircle className="h-3.5 w-3.5 text-emerald-600" />
                <span>Design System</span>
              </div>
              <p className="mt-1 text-muted-foreground font-mono">Tailwind CSS + shadcn/ui</p>
            </div>
            <div className="rounded-md border border-border bg-muted/30 p-3">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <Database className="h-3.5 w-3.5 text-primary" />
                <span>Backend Link</span>
              </div>
              <p className="mt-1 text-muted-foreground font-mono">
                {isSupabaseConfigured ? 'Supabase Configured' : 'Awaiting .env Setup'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Core Laboratory Modules */}
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
          Core Laboratory Operations
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card className="hover:border-primary/40 transition-colors">
            <CardHeader className="p-5 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">Component Catalog</CardTitle>
                <div className="rounded-md bg-primary/10 p-2 text-primary">
                  <Cpu className="h-4 w-4" />
                </div>
              </div>
              <CardDescription className="text-xs">
                Microcontrollers, sensors, ICs, passives, and storage bin coordinates.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              <Button asChild variant="outline" size="sm" className="w-full text-xs">
                <Link to="/inventory">
                  Browse Module <ArrowRight className="ml-1 h-3 w-3" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="hover:border-primary/40 transition-colors">
            <CardHeader className="p-5 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">Borrowing Requests</CardTitle>
                <div className="rounded-md bg-primary/10 p-2 text-primary">
                  <ClipboardList className="h-4 w-4" />
                </div>
              </div>
              <CardDescription className="text-xs">
                Student loan requests, stock reservations, authorizations, and returns.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              <Button asChild variant="outline" size="sm" className="w-full text-xs">
                <Link to="/borrowing">
                  Browse Module <ArrowRight className="ml-1 h-3 w-3" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="hover:border-primary/40 transition-colors">
            <CardHeader className="p-5 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">User Directory</CardTitle>
                <div className="rounded-md bg-primary/10 p-2 text-primary">
                  <Users className="h-4 w-4" />
                </div>
              </div>
              <CardDescription className="text-xs">
                Role-based privileges for administrators, assistants, faculty, and students.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              <Button asChild variant="outline" size="sm" className="w-full text-xs">
                <Link to="/users">
                  Browse Module <ArrowRight className="ml-1 h-3 w-3" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="hover:border-primary/40 transition-colors">
            <CardHeader className="p-5 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">Reports & Audit</CardTitle>
                <div className="rounded-md bg-primary/10 p-2 text-primary">
                  <FileBarChart className="h-4 w-4" />
                </div>
              </div>
              <CardDescription className="text-xs">
                Immutable inventory transactions, stock movements, and consumption audits.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              <Button asChild variant="outline" size="sm" className="w-full text-xs">
                <Link to="/reports">
                  Browse Module <ArrowRight className="ml-1 h-3 w-3" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
