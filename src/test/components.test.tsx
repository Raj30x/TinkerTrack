import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { MetricCard } from '@/components/common/MetricCard';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { Cpu } from 'lucide-react';

describe('Common UI Components', () => {
  it('renders StatusBadge for stock status correctly', () => {
    const { rerender } = render(<StatusBadge status="available" type="stock" />);
    expect(screen.getByText('In Stock')).toBeInTheDocument();

    rerender(<StatusBadge status="low_stock" type="stock" />);
    expect(screen.getByText('Low Stock')).toBeInTheDocument();

    rerender(<StatusBadge status="out_of_stock" type="stock" />);
    expect(screen.getByText('Out of Stock')).toBeInTheDocument();
  });

  it('renders MetricCard with title, value, and description', () => {
    render(
      <MetricCard
        title="Active Microcontrollers"
        value={42}
        description="Available on shelf A"
        icon={Cpu}
      />
    );
    expect(screen.getByText('Active Microcontrollers')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('Available on shelf A')).toBeInTheDocument();
  });

  it('renders PageHeader with title and actions', () => {
    render(
      <PageHeader
        title="Hardware Inventory"
        description="Browse components"
        actions={<button>Export</button>}
      />
    );
    expect(screen.getByText('Hardware Inventory')).toBeInTheDocument();
    expect(screen.getByText('Browse components')).toBeInTheDocument();
    expect(screen.getByText('Export')).toBeInTheDocument();
  });

  it('renders EmptyState with action button', () => {
    render(
      <EmptyState
        icon={Cpu}
        title="No hardware components"
        description="Catalog is currently empty."
        actionLabel="Register Item"
        onAction={() => {}}
      />
    );
    expect(screen.getByText('No hardware components')).toBeInTheDocument();
    expect(screen.getByText('Catalog is currently empty.')).toBeInTheDocument();
    expect(screen.getByText('Register Item')).toBeInTheDocument();
  });
});
