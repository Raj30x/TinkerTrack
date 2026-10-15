import React from 'react';
import { Cpu } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const InventoryPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 pb-5 border-b border-border sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Component Inventory
            </h1>
            <Badge variant="outline" className="font-mono text-xs">
              Module Scaffold
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage electronic components, technical datasheets, storage locations, and live stock levels.
          </p>
        </div>
      </div>

      <Card className="border-dashed border-border bg-card/60">
        <CardContent className="flex min-h-[320px] flex-col items-center justify-center p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary ring-8 ring-primary/5">
            <Cpu className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-foreground">
            Inventory Management Module
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground leading-relaxed">
            The component catalog, SKU search, category filters, and stock adjustment dialogs are planned for Phase 3. The foundation schema and tables are prepared in the database migration.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default InventoryPage;
