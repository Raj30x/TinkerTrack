import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComponentCatalog } from '@/features/inventory/ComponentCatalog';
import { ComponentDetailDialog } from '@/features/inventory/ComponentDetailDialog';
import { StockReceiptDialog } from '@/features/inventory/StockReceiptDialog';
import { StockAdjustmentDialog } from '@/features/inventory/StockAdjustmentDialog';
import { AuthContext, type AuthContextType } from '@/features/auth/context';
import { inventoryService } from '@/services/inventory';
import type { ComponentWithRelations, CategoryRow, StorageLocationRow } from '@/types/inventory';
import type { UserProfile, UserRole } from '@/types';

// Mock Sonner toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

// Mock inventoryService
vi.mock('@/services/inventory', () => ({
  inventoryService: {
    fetchComponents: vi.fn(),
    fetchCategories: vi.fn(),
    fetchStorageLocations: vi.fn(),
    fetchInventoryMetrics: vi.fn(),
    fetchComponentById: vi.fn(),
    fetchComponentTransactions: vi.fn(),
    createComponent: vi.fn(),
    updateComponent: vi.fn(),
    toggleComponentActive: vi.fn(),
    recordStockReceipt: vi.fn(),
    adjustStock: vi.fn(),
  },
}));

const mockCategories: CategoryRow[] = [
  {
    id: '33333333-3333-3333-3333-333333333333',
    name: 'Integrated Circuits',
    slug: 'integrated-circuits',
    description: 'Analog and digital ICs',
    parent_id: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: '44444444-4444-4444-4444-444444444444',
    name: 'Sensors',
    slug: 'sensors',
    description: 'Transducer modules',
    parent_id: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

const mockLocations: StorageLocationRow[] = [
  {
    id: '55555555-5555-5555-5555-555555555555',
    lab_name: 'Electronics Lab A',
    cabinet: 'Cabinet B',
    shelf: 'Shelf 1',
    bin: 'Bin IC-01',
    description: 'Anti-static IC trays',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

const mockComponents: ComponentWithRelations[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    sku: 'IC-NE555P',
    name: 'NE555 Precision Timer IC',
    category_id: '33333333-3333-3333-3333-333333333333',
    category: { id: '33333333-3333-3333-3333-333333333333', name: 'Integrated Circuits', slug: 'integrated-circuits' },
    storage_location_id: '55555555-5555-5555-5555-555555555555',
    storage_location_rel: {
      id: '55555555-5555-5555-5555-555555555555',
      lab_name: 'Electronics Lab A',
      cabinet: 'Cabinet B',
      shelf: 'Shelf 1',
      bin: 'Bin IC-01',
      description: 'Anti-static IC trays',
    },
    storage_location: 'Cabinet B / Shelf 1 / Bin IC-01',
    manufacturer: 'Texas Instruments',
    manufacturer_part_number: 'NE555P',
    package_type: 'DIP-8',
    description: 'Industry-standard precision timer',
    unit_of_measurement: 'pcs',
    quantity_on_hand: 50,
    quantity_reserved: 5,
    total_quantity: 50,
    available_quantity: 45,
    reserved_quantity: 5,
    min_threshold: 10,
    datasheet_url: 'https://www.ti.com/ne555.pdf',
    image_url: null,
    is_active: true,
    created_by: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    sku: 'SEN-BME280',
    name: 'BME280 Environmental Sensor',
    category_id: '44444444-4444-4444-4444-444444444444',
    category: { id: '44444444-4444-4444-4444-444444444444', name: 'Sensors', slug: 'sensors' },
    storage_location_id: '55555555-5555-5555-5555-555555555555',
    storage_location_rel: {
      id: '55555555-5555-5555-5555-555555555555',
      lab_name: 'Electronics Lab A',
      cabinet: 'Cabinet B',
      shelf: 'Shelf 1',
      bin: 'Bin S-01',
      description: 'Sensor trays',
    },
    storage_location: 'Cabinet B / Shelf 1 / Bin S-01',
    manufacturer: 'Bosch Sensortec',
    manufacturer_part_number: 'BME280',
    package_type: 'Module',
    description: 'Temperature and humidity sensor',
    unit_of_measurement: 'pcs',
    quantity_on_hand: 4,
    quantity_reserved: 0,
    total_quantity: 4,
    available_quantity: 4,
    reserved_quantity: 0,
    min_threshold: 8, // Low stock: 4 <= 8
    datasheet_url: 'https://www.bosch.com/bme280.pdf',
    image_url: null,
    is_active: true,
    created_by: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

function createMockAuthContext(role: UserRole = 'student'): AuthContextType {
  const user: UserProfile = {
    id: `usr-${role}-01`,
    email: `${role}@university.edu`,
    full_name: `${role.toUpperCase()} Member`,
    role,
    department: 'Electronics',
    student_id: 'ID-001',
    phone: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };

  return {
    session: null,
    user,
    profile: null,
    role,
    isAuthenticated: true,
    isLoading: false,
    isConfigured: true,
    isAdmin: role === 'admin',
    isLabAssistant: role === 'lab_assistant',
    isStaff: role === 'admin' || role === 'lab_assistant' || role === 'faculty',
    isStudent: role === 'student',
    signIn: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
    resetPassword: vi.fn(),
    updatePassword: vi.fn(),
    refreshProfile: vi.fn(),
    resendVerification: vi.fn(),
  };
}

describe('Phase 4 Inventory Frontend Components', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(inventoryService.fetchCategories).mockResolvedValue(mockCategories);
    vi.mocked(inventoryService.fetchStorageLocations).mockResolvedValue(mockLocations);
    vi.mocked(inventoryService.fetchInventoryMetrics).mockResolvedValue({
      totalComponents: 2,
      activeComponents: 2,
      totalQuantityOnHand: 54,
      totalQuantityReserved: 5,
      totalAvailableQuantity: 49,
      lowStockCount: 1,
      outOfStockCount: 0,
    });
    vi.mocked(inventoryService.fetchComponents).mockResolvedValue({
      data: mockComponents,
      count: 2,
      page: 1,
      pageSize: 10,
      totalPages: 1,
    });
  });

  describe('ComponentCatalog Rendering and Role-Based Controls', () => {
    it('renders search, category selector, components list, and stock counts', async () => {
      render(
        <AuthContext.Provider value={createMockAuthContext('student')}>
          <ComponentCatalog />
        </AuthContext.Provider>
      );

      await waitFor(() => {
        expect(screen.getByText('Component Inventory Catalog')).toBeInTheDocument();
        expect(screen.getByText('NE555 Precision Timer IC')).toBeInTheDocument();
        expect(screen.getByText('BME280 Environmental Sensor')).toBeInTheDocument();
        expect(screen.getByText('IC-NE555P')).toBeInTheDocument();
        expect(screen.getByText('SEN-BME280')).toBeInTheDocument();
      });

      // Low stock badge on BME280
      expect(screen.getByText('Low Stock')).toBeInTheDocument();
    });

    it.each(['student', 'admin', 'lab_assistant'] as const)(
      'requests the appropriate inventory visibility for %s',
      async (role) => {
        render(
          <AuthContext.Provider value={createMockAuthContext(role)}>
            <ComponentCatalog />
          </AuthContext.Provider>
        );

        await waitFor(() => {
          expect(inventoryService.fetchComponents).toHaveBeenCalledWith(
            expect.objectContaining({ activeOnly: role === 'student' || undefined }),
          );
        });
        const inactiveFilter = screen.queryByText('Inactive', { selector: 'button' });
        if (role === 'student') expect(inactiveFilter).not.toBeInTheDocument();
        else expect(inactiveFilter).toBeInTheDocument();
      },
    );

    it('hides inventory modification controls from students', async () => {
      render(
        <AuthContext.Provider value={createMockAuthContext('student')}>
          <ComponentCatalog />
        </AuthContext.Provider>
      );

      await waitFor(() => {
        expect(screen.getByText('NE555 Precision Timer IC')).toBeInTheDocument();
      });

      // Student cannot see Add Component, Receive Stock, Adjust Stock
      expect(screen.queryByText('Add Component')).not.toBeInTheDocument();
      expect(screen.queryByTitle('Record Stock Receipt')).not.toBeInTheDocument();
      expect(screen.queryByTitle('Justified Stock Adjustment')).not.toBeInTheDocument();
      expect(screen.queryByTitle('Edit Component')).not.toBeInTheDocument();
    });

    it('renders administrative management controls for lab staff (admin / lab_assistant)', async () => {
      render(
        <AuthContext.Provider value={createMockAuthContext('lab_assistant')}>
          <ComponentCatalog />
        </AuthContext.Provider>
      );

      await waitFor(() => {
        expect(screen.getByText('Add Component')).toBeInTheDocument();
      });

      // Staff can see Receive Stock and Adjust Stock actions
      const receiptButtons = screen.getAllByTitle('Record Stock Receipt');
      expect(receiptButtons.length).toBeGreaterThan(0);

      const adjustButtons = screen.getAllByTitle('Justified Stock Adjustment');
      expect(adjustButtons.length).toBeGreaterThan(0);
    });

    it('triggers search query when user types into the search field', async () => {
      const user = userEvent.setup();
      render(
        <AuthContext.Provider value={createMockAuthContext('student')}>
          <ComponentCatalog />
        </AuthContext.Provider>
      );

      await waitFor(() => {
        expect(screen.getByText('NE555 Precision Timer IC')).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText(/Search by name, SKU/i);
      await user.type(searchInput, '555');

      await waitFor(() => {
        expect(inventoryService.fetchComponents).toHaveBeenCalledWith(
          expect.objectContaining({ search: '555' })
        );
      });
    });
  });

  describe('ComponentDetailDialog', () => {
    it('renders specifications, storage bin location, and safe datasheet link', () => {
      render(
        <AuthContext.Provider value={createMockAuthContext('student')}>
          <ComponentDetailDialog
            component={mockComponents[0]!}
            open={true}
            onOpenChange={vi.fn()}
          />
        </AuthContext.Provider>
      );

      expect(screen.getByText('NE555 Precision Timer IC')).toBeInTheDocument();
      expect(screen.getByText('DIP-8')).toBeInTheDocument();
      expect(screen.getByText('Texas Instruments')).toBeInTheDocument();

      // Safe technical datasheet external link
      const link = screen.getByRole('link', { name: /Technical Datasheet/i });
      expect(link).toBeInTheDocument();
      expect(link).toHaveAttribute('href', 'https://www.ti.com/ne555.pdf');
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });
  });

  describe('StockReceiptDialog', () => {
    it('computes live incoming stock total and submits to inventoryService.recordStockReceipt', async () => {
      const user = userEvent.setup();
      const onSuccess = vi.fn();
      vi.mocked(inventoryService.recordStockReceipt).mockResolvedValue({
        success: true,
        transaction_number: 'TXN-2026-00001',
      });

      render(
        <StockReceiptDialog
          component={mockComponents[0]!}
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={onSuccess}
        />
      );

      // Current stock is 50, default is 1 => Result: 51
      expect(screen.getByText('Record Stock Receipt')).toBeInTheDocument();
      expect(screen.getByText('50')).toBeInTheDocument();

      const qtyInput = screen.getByLabelText(/Quantity Received/i);
      await user.clear(qtyInput);
      await user.type(qtyInput, '25');

      // Result: 50 + 25 = 75
      expect(screen.getByText('75')).toBeInTheDocument();

      const submitBtn = screen.getByRole('button', { name: 'Record Receipt' });
      await user.click(submitBtn);

      await waitFor(() => {
        expect(inventoryService.recordStockReceipt).toHaveBeenCalledWith(
          expect.objectContaining({
            componentId: '11111111-1111-1111-1111-111111111111',
            quantity: 25,
          })
        );
        expect(onSuccess).toHaveBeenCalled();
      });
    });
  });

  describe('StockAdjustmentDialog', () => {
    it('displays invariant warning when adjustment delta pushes physical stock below zero', async () => {
      const user = userEvent.setup();

      render(
        <StockAdjustmentDialog
          component={mockComponents[0]!} // quantity_on_hand: 50, reserved: 5
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={vi.fn()}
        />
      );

      const deltaInput = screen.getByLabelText(/Quantity Delta/i);
      // Delta of -60 when stock is 50 => Result: -10 (negative stock)
      await user.clear(deltaInput);
      await user.type(deltaInput, '-60');

      await waitFor(() => {
        expect(screen.getByText('Database Invariant Violation')).toBeInTheDocument();
        expect(
          screen.getByText(/Adjustment results in negative stock/i)
        ).toBeInTheDocument();
      });
    });

    it('displays invariant warning when delta reduces physical stock below reserved loan stock', async () => {
      const user = userEvent.setup();

      render(
        <StockAdjustmentDialog
          component={mockComponents[0]!} // quantity_on_hand: 50, reserved: 5
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={vi.fn()}
        />
      );

      const deltaInput = screen.getByLabelText(/Quantity Delta/i);
      // Delta of -48 when stock is 50 => Result: 2, but 5 are reserved!
      await user.clear(deltaInput);
      await user.type(deltaInput, '-48');

      await waitFor(() => {
        expect(screen.getByText('Database Invariant Violation')).toBeInTheDocument();
        expect(
          screen.getByText(/cannot be lower than currently reserved hardware loans/i)
        ).toBeInTheDocument();
      });
    });
  });
});
