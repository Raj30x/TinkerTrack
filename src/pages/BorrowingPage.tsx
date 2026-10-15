import React from 'react';
import { ClipboardList } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const BorrowingPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 pb-5 border-b border-border sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Borrowing Requests
            </h1>
            <Badge variant="outline" className="font-mono text-xs">
              Module Scaffold
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Student hardware loan requests, staff approvals, component checkouts, and returns.
          </p>
        </div>
      </div>

      <Card className="border-dashed border-border bg-card/60">
        <CardContent className="flex min-h-[320px] flex-col items-center justify-center p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary ring-8 ring-primary/5">
            <ClipboardList className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-foreground">
            Borrowing Operations Module
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground leading-relaxed">
            The student hardware request workflow, atomic stock reservations, staff issuance, and return reconciliation are planned for Phase 4.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default BorrowingPage;
