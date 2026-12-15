import React from 'react';
import { AlertTriangle, CheckCircle2, ArrowRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface LowStockSummaryProps {
  lowStockCount: number;
  outOfStockCount: number;
  isFilterActive: boolean;
  onToggleFilter: () => void;
}

export const LowStockSummary: React.FC<LowStockSummaryProps> = ({
  lowStockCount,
  outOfStockCount,
  isFilterActive,
  onToggleFilter,
}) => {
  const totalNeedingReplenishment = lowStockCount + outOfStockCount;

  if (totalNeedingReplenishment === 0) {
    return (
      <Card className="border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-500/10">
        <CardContent className="p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 shrink-0">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-semibold text-foreground">
                Inventory Levels Fully Calibrated
              </div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                All cataloged components are currently stocked above their minimum reorder thresholds.
              </div>
            </div>
          </div>
          <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-xs">
            Replenishment Not Required
          </Badge>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-amber-500/30 bg-amber-500/5 dark:bg-amber-500/10">
      <CardContent className="p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-foreground">
                Replenishment Attention Required
              </span>
              <Badge variant="outline" className="border-amber-500/40 text-amber-600 dark:text-amber-400 font-mono text-[10px]">
                {totalNeedingReplenishment} Item{totalNeedingReplenishment === 1 ? '' : 's'}
              </Badge>
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              <span className="font-semibold text-foreground">{lowStockCount}</span> item{lowStockCount === 1 ? '' : 's'} at or below minimum reorder threshold
              {outOfStockCount > 0 && (
                <>
                  {' '}• <span className="font-semibold text-red-600 dark:text-red-400">{outOfStockCount}</span> completely depleted (out of stock)
                </>
              )}
            </div>
          </div>
        </div>

        <Button
          type="button"
          size="action"
          variant={isFilterActive ? 'default' : 'outline'}
          className="text-xs h-8 shrink-0 w-full sm:w-auto"
          onClick={onToggleFilter}
        >
          {isFilterActive ? 'Show All Catalog Components' : 'Filter Replenishment List'}
          <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
        </Button>
      </CardContent>
    </Card>
  );
};

export default LowStockSummary;
