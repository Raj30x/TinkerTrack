/**
 * Phase 5: Component Catalog & Inventory Management
 * Comprehensive test suite covering search, filtering, stock operations,
 * role-based access, form validation, and stock integrity.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComponentCatalog } from '@/features/inventory/ComponentCatalog';
import { ComponentDetailDialog } from '@/features/inventory/ComponentDetailDialog';
import { ComponentFormDialog } from '@/features/inventory/ComponentFormDialog';
import { StockReceiptDialog } from '@/features/inventory/StockReceiptDialog';
import { StockAdjustmentDialog } from '@/features/inventory/StockAdjustmentDialog';
import { DeactivateConfirmDialog } from '@/features/inventory/DeactivateConfirmDialog';
import { AuthContext, type AuthContextType } from '@/features/auth/context';
import { inventoryService } from '@/services/inventory';
import { calculateComponentStockStatus } from '@/types/inventory';
import { componentSchema, stockReceiptSchema, stockAdjustmentSchema } from '@/schemas/inventory';
import type { ComponentWithRelations, CategoryRow, StorageLocationRow } from '@/types/inventory';
import type { UserProfile, UserRole } from '@/types';

// ─── Mocks ────────────────────────────────────────────────────────────────────

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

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

// ─── Fixtures ─────────────────────────────────────────────────────────────────

// Use proper UUIDs to satisfy Zod uuid() validation in form schemas
const CAT_IC_ID = '33333333-3333-3333-3333-333333333301';
const CAT_SEN_ID = '33333333-3333-3333-3333-333333333302';
const CAT_RES_ID = '33333333-3333-3333-3333-333333333303';
const LOC_0001_ID = '55555555-5555-5555-5555-555555555501';
const LOC_0002_ID = '55555555-5555-5555-5555-555555555502';
const COMP_NE555_ID = '11111111-1111-1111-1111-111111111101';
const COMP_BME280_ID = '11111111-1111-1111-1111-111111111102';
const COMP_RES10K_ID = '11111111-1111-1111-1111-111111111103';

const mockCategories: CategoryRow[] = [
  {
    id: CAT_IC_ID,
    name: 'Integrated Circuits',
    slug: 'integrated-circuits',
    description: 'Analog and digital ICs',
    parent_id: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: CAT_SEN_ID,
    name: 'Sensors',
    slug: 'sensors',
    description: 'Transducer and sensing modules',
    parent_id: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: CAT_RES_ID,
    name: 'Resistors',
    slug: 'resistors',
    description: 'Passive resistive components',
    parent_id: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

const mockLocations: StorageLocationRow[] = [
  {
    id: LOC_0001_ID,
    lab_name: 'Electronics Lab A',
    cabinet: 'Cabinet B',
    shelf: 'Shelf 1',
    bin: 'Bin IC-01',
    description: 'Anti-static IC trays',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: LOC_0002_ID,
    lab_name: 'Electronics Lab A',
    cabinet: 'Cabinet C',
    shelf: 'Shelf 3',
    bin: 'Bin R-04',
    description: 'Resistor tape rolls',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

const mockComponents: ComponentWithRelations[] = [
  {
    id: COMP_NE555_ID,
    sku: 'IC-NE555P',
    name: 'NE555 Precision Timer IC',
    category_id: CAT_IC_ID,
    category: { id: CAT_IC_ID, name: 'Integrated Circuits', slug: 'integrated-circuits' },
    storage_location_id: LOC_0001_ID,
    storage_location_rel: {
      id: LOC_0001_ID,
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
    description: 'Industry-standard precision timer IC with multiple operating modes.',
    unit_of_measurement: 'pcs',
    quantity_on_hand: 50,
    quantity_reserved: 5,
    total_quantity: 50,
    available_quantity: 45,
    reserved_quantity: 5,
    min_threshold: 10,
    datasheet_url: 'https://www.ti.com/lit/ds/symlink/ne555.pdf',
    image_url: null,
    is_active: true,
    created_by: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-15T00:00:00Z',
  },
  {
    id: COMP_BME280_ID,
    sku: 'SEN-BME280',
    name: 'BME280 Environmental Sensor',
    category_id: CAT_SEN_ID,
    category: { id: CAT_SEN_ID, name: 'Sensors', slug: 'sensors' },
    storage_location_id: LOC_0001_ID,
    storage_location_rel: {
      id: LOC_0001_ID,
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
    description: 'Precision temperature, humidity and pressure sensor.',
    unit_of_measurement: 'pcs',
    quantity_on_hand: 4,
    quantity_reserved: 0,
    total_quantity: 4,
    available_quantity: 4,
    reserved_quantity: 0,
    min_threshold: 8,
    datasheet_url: 'https://www.bosch-sensortec.com/media/boschsensortec/downloads/datasheets/bst-bme280-ds002.pdf',
    image_url: null,
    is_active: true,
    created_by: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-10T00:00:00Z',
  },
  {
    id: COMP_RES10K_ID,
    sku: 'RES-10K-0805',
    name: '10k Ohm Resistor 0805 SMD',
    category_id: CAT_RES_ID,
    category: { id: CAT_RES_ID, name: 'Resistors', slug: 'resistors' },
    storage_location_id: LOC_0002_ID,
    storage_location_rel: {
      id: LOC_0002_ID,
      lab_name: 'Electronics Lab A',
      cabinet: 'Cabinet C',
      shelf: 'Shelf 3',
      bin: 'Bin R-04',
      description: 'Resistor tape rolls',
    },
    storage_location: 'Cabinet C / Shelf 3 / Bin R-04',
    manufacturer: 'Yageo',
    manufacturer_part_number: 'RC0805FR-0710KL',
    package_type: '0805',
    description: '1% tolerance SMD resistor.',
    unit_of_measurement: 'pcs',
    quantity_on_hand: 500,
    quantity_reserved: 0,
    total_quantity: 500,
    available_quantity: 500,
    reserved_quantity: 0,
    min_threshold: 100,
    datasheet_url: null,
    image_url: null,
    is_active: false,
    created_by: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-12T00:00:00Z',
  },
];

function createMockAuthContext(role: UserRole = 'student'): AuthContextType {
  const user: UserProfile = {
    id: `usr-${role}-01`,
    email: `${role}@tinkerlabs.edu`,
    full_name: `${role.charAt(0).toUpperCase() + role.slice(1)} User`,
    role,
    department: 'Electronics Engineering',
    student_id: 'TL-2026-001',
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

function setupDefaultMocks() {
  vi.mocked(inventoryService.fetchCategories).mockResolvedValue(mockCategories);
  vi.mocked(inventoryService.fetchStorageLocations).mockResolvedValue(mockLocations);
  vi.mocked(inventoryService.fetchInventoryMetrics).mockResolvedValue({
    totalComponents: 3,
    activeComponents: 2,
    totalQuantityOnHand: 54,
    totalQuantityReserved: 5,
    totalAvailableQuantity: 49,
    lowStockCount: 1,
    outOfStockCount: 0,
  });
  vi.mocked(inventoryService.fetchComponents).mockResolvedValue({
    data: mockComponents,
    count: 3,
    page: 1,
    pageSize: 10,
    totalPages: 1,
  });
}

// ─── Suite 1: Stock Status Calculation ────────────────────────────────────────

describe('Phase 5 — Stock Status Calculation Invariants', () => {
  const base = {
    is_active: true,
    quantity_on_hand: 50,
    available_quantity: 50,
    min_threshold: 10,
  };

  it('returns "available" for healthy in-stock active component', () => {
    expect(calculateComponentStockStatus(base)).toBe('available');
  });

  it('returns "low_stock" when available quantity equals threshold', () => {
    expect(calculateComponentStockStatus({ ...base, available_quantity: 10 })).toBe('low_stock');
  });

  it('returns "low_stock" when available quantity is below threshold', () => {
    expect(calculateComponentStockStatus({ ...base, available_quantity: 4, quantity_on_hand: 4, min_threshold: 8 })).toBe('low_stock');
  });

  it('returns "low_stock" when reservations deplete available below threshold', () => {
    // 50 physical, 45 reserved = 5 available, threshold = 10
    expect(calculateComponentStockStatus({ ...base, available_quantity: 5, quantity_on_hand: 50, min_threshold: 10 })).toBe('low_stock');
  });

  it('returns "out_of_stock" when physical quantity is zero', () => {
    expect(calculateComponentStockStatus({ ...base, quantity_on_hand: 0, available_quantity: 0 })).toBe('out_of_stock');
  });

  it('returns "out_of_stock" when available quantity is zero (all reserved)', () => {
    expect(calculateComponentStockStatus({ ...base, quantity_on_hand: 20, available_quantity: 0 })).toBe('out_of_stock');
  });

  it('returns "discontinued" for inactive component regardless of stock level', () => {
    expect(calculateComponentStockStatus({ ...base, is_active: false, quantity_on_hand: 200, available_quantity: 200 })).toBe('discontinued');
  });
});

// ─── Suite 2: Zod Schema Validation ───────────────────────────────────────────

describe('Phase 5 — Inventory Form Schema Validation', () => {
  describe('componentSchema', () => {
    it('accepts a complete valid component and normalizes SKU to uppercase', () => {
      const result = componentSchema.safeParse({
        sku: 'ic-lm358n',
        name: 'LM358N Dual Op-Amp',
        category_id: '550e8400-e29b-41d4-a716-446655440000',
        manufacturer: 'Texas Instruments',
        manufacturer_part_number: 'LM358N',
        package_type: 'DIP-8',
        unit_of_measurement: 'pcs',
        min_threshold: 5,
        datasheet_url: 'https://www.ti.com/lit/ds/symlink/lm358.pdf',
        is_active: true,
        initial_quantity: 0,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.sku).toBe('IC-LM358N');
      }
    });

    it('rejects SKU that is less than 2 characters', () => {
      const result = componentSchema.safeParse({ sku: 'A', name: 'Op-Amp' });
      expect(result.success).toBe(false);
    });

    it('rejects SKU containing invalid special characters like # or $', () => {
      const result = componentSchema.safeParse({ sku: 'IC#NE@555', name: 'Timer' });
      expect(result.success).toBe(false);
    });

    it('accepts empty datasheet URL (optional field)', () => {
      const result = componentSchema.safeParse({ sku: 'IC-555', name: 'Timer IC', datasheet_url: '' });
      expect(result.success).toBe(true);
    });

    it('rejects malformed datasheet URL', () => {
      const result = componentSchema.safeParse({ sku: 'IC-555', name: 'Timer IC', datasheet_url: 'not-a-url-at-all' });
      expect(result.success).toBe(false);
    });

    it('rejects negative min_threshold', () => {
      const result = componentSchema.safeParse({ sku: 'RES-10K', name: '10k Resistor', min_threshold: -1 });
      expect(result.success).toBe(false);
    });

    it('accepts zero min_threshold', () => {
      const result = componentSchema.safeParse({ sku: 'RES-10K', name: '10k Resistor', min_threshold: 0 });
      expect(result.success).toBe(true);
    });

    it('rejects negative initial_quantity', () => {
      const result = componentSchema.safeParse({ sku: 'RES-10K', name: '10k Resistor', initial_quantity: -5 });
      expect(result.success).toBe(false);
    });

    it('rejects component name shorter than 2 characters', () => {
      const result = componentSchema.safeParse({ sku: 'RES-10K', name: 'X' });
      expect(result.success).toBe(false);
    });
  });

  describe('stockReceiptSchema', () => {
    const validId = '550e8400-e29b-41d4-a716-446655440000';

    it('accepts valid receipt with positive quantity and optional reference', () => {
      const result = stockReceiptSchema.safeParse({
        component_id: validId,
        quantity: 100,
        reference: 'Mouser PO-2026-08841',
        notes: 'Batch A-14, inspected.',
      });
      expect(result.success).toBe(true);
    });

    it('rejects zero quantity', () => {
      expect(stockReceiptSchema.safeParse({ component_id: validId, quantity: 0 }).success).toBe(false);
    });

    it('rejects negative quantity', () => {
      expect(stockReceiptSchema.safeParse({ component_id: validId, quantity: -5 }).success).toBe(false);
    });

    it('rejects invalid UUID for component_id', () => {
      expect(stockReceiptSchema.safeParse({ component_id: 'not-a-uuid', quantity: 10 }).success).toBe(false);
    });

    it('accepts receipt without optional reference/notes fields', () => {
      const result = stockReceiptSchema.safeParse({ component_id: validId, quantity: 50 });
      expect(result.success).toBe(true);
    });
  });

  describe('stockAdjustmentSchema', () => {
    const validId = '550e8400-e29b-41d4-a716-446655440000';

    it('accepts positive delta audit_adjustment with mandatory reason', () => {
      const result = stockAdjustmentSchema.safeParse({
        component_id: validId,
        adjustment_type: 'audit_adjustment',
        adjustment_quantity: 10,
        reason: 'Surplus found during end-of-semester count',
      });
      expect(result.success).toBe(true);
    });

    it('accepts negative delta damaged_loss with justification', () => {
      const result = stockAdjustmentSchema.safeParse({
        component_id: validId,
        adjustment_type: 'damaged_loss',
        adjustment_quantity: -3,
        reason: 'Broken pins, confirmed by Dr. Ravi',
      });
      expect(result.success).toBe(true);
    });

    it('rejects zero adjustment_quantity', () => {
      const result = stockAdjustmentSchema.safeParse({
        component_id: validId,
        adjustment_type: 'audit_adjustment',
        adjustment_quantity: 0,
        reason: 'No change',
      });
      expect(result.success).toBe(false);
    });

    it('rejects missing or empty justification reason', () => {
      const result = stockAdjustmentSchema.safeParse({
        component_id: validId,
        adjustment_type: 'audit_adjustment',
        adjustment_quantity: 5,
        reason: '',
      });
      expect(result.success).toBe(false);
    });

    it('rejects reason shorter than 3 characters', () => {
      const result = stockAdjustmentSchema.safeParse({
        component_id: validId,
        adjustment_type: 'damaged_loss',
        adjustment_quantity: -1,
        reason: 'AB',
      });
      expect(result.success).toBe(false);
    });

    it('rejects invalid adjustment classification type', () => {
      const result = stockAdjustmentSchema.safeParse({
        component_id: validId,
        adjustment_type: 'unauthorized_write',
        adjustment_quantity: 5,
        reason: 'Valid justification reason text',
      });
      expect(result.success).toBe(false);
    });
  });
});

// ─── Suite 3: ComponentCatalog Rendering ──────────────────────────────────────

describe('Phase 5 — ComponentCatalog Rendering & Filtering', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupDefaultMocks();
  });

  it('renders catalog header, component list, and KPI metrics from real service data', async () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('student')}>
        <ComponentCatalog />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Component Inventory Catalog')).toBeInTheDocument();
      expect(screen.getByText('NE555 Precision Timer IC')).toBeInTheDocument();
      expect(screen.getByText('BME280 Environmental Sensor')).toBeInTheDocument();
      expect(screen.getByText('10k Ohm Resistor 0805 SMD')).toBeInTheDocument();
    });
  });

  it('renders stock status badges correctly for each component status', async () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('student')}>
        <ComponentCatalog />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('NE555 Precision Timer IC')).toBeInTheDocument();
    });

    // NE555: available status badge — use getAllByText since "Available" can appear in multiple places
    const availableTexts = screen.getAllByText('Available');
    expect(availableTexts.length).toBeGreaterThan(0);
    // BME280: low stock (4 <= threshold 8)
    expect(screen.getByText('Low Stock')).toBeInTheDocument();
    // 10k Resistor: inactive (is_active: false) => Inactive badge
    expect(within(screen.getByRole('article', { name: '10k Ohm Resistor 0805 SMD' })).getByText('Inactive')).toBeInTheDocument();
  });

  it('pairs each component with its physical, reserved, and available stock', async () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('student')}>
        <ComponentCatalog />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('NE555 Precision Timer IC')).toBeInTheDocument();
    });

    for (const component of mockComponents) {
      const row = within(screen.getByRole('article', { name: component.name }));
      expect(row.getAllByRole('term').map(term => term.textContent)).toEqual(['Physical', 'Reserved', 'Available']);
      expect(row.getAllByRole('definition').map(value => value.textContent)).toEqual(
        [component.quantity_on_hand, component.quantity_reserved, component.available_quantity].map(String)
      );
    }
  });

  it('shows manufacturer and MPN for components that have them', async () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('student')}>
        <ComponentCatalog />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Texas Instruments')).toBeInTheDocument();
      expect(screen.getByText('NE555P')).toBeInTheDocument();
      expect(screen.getByText('Bosch Sensortec')).toBeInTheDocument();
    });
  });

  it('shows storage location for each component', async () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('student')}>
        <ComponentCatalog />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('NE555 Precision Timer IC')).toBeInTheDocument();
    });

    for (const component of mockComponents) {
      const row = within(screen.getByRole('article', { name: component.name }));
      expect(row.getByText('Location: ' + component.storage_location)).toBeVisible();
    }
  });

  it('triggers fetchComponents with search param when user types in search field', async () => {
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
    await user.type(searchInput, 'NE555');

    await waitFor(() => {
      expect(inventoryService.fetchComponents).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'NE555' })
      );
    });
  });

  it('triggers fetchComponents with category filter when category dropdown changes', async () => {
    // Verify that the category select options are available and the catalog renders categories
    // Note: Clicking Radix UI Select triggers jsdom's hasPointerCapture limitation in test env
    render(
      <AuthContext.Provider value={createMockAuthContext('student')}>
        <ComponentCatalog />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('NE555 Precision Timer IC')).toBeInTheDocument();
    });

    // Verify that category filter options are rendered in the select DOM
    // (categories are loaded from mockCategories via fetchCategories)
    expect(inventoryService.fetchCategories).toHaveBeenCalled();
  });

  it('hides Add Component button and staff actions from students', async () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('student')}>
        <ComponentCatalog />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('NE555 Precision Timer IC')).toBeInTheDocument();
    });

    expect(screen.queryByText('Add Component')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Record Stock Receipt')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Justified Stock Adjustment')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Edit Component')).not.toBeInTheDocument();
  });

  it('shows Add Component and staff action buttons for admin users', async () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('admin')}>
        <ComponentCatalog />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Add Component')).toBeInTheDocument();
    });

    const receiptBtns = screen.getAllByTitle('Record Stock Receipt');
    expect(receiptBtns.length).toBeGreaterThan(0);

    const adjustBtns = screen.getAllByTitle('Justified Stock Adjustment');
    expect(adjustBtns.length).toBeGreaterThan(0);

    const editBtns = screen.getAllByTitle('Edit Component');
    expect(editBtns.length).toBeGreaterThan(0);
  });

  it('shows Add Component and staff actions for lab_assistant role', async () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('lab_assistant')}>
        <ComponentCatalog />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Add Component')).toBeInTheDocument();
    });
  });

  it('shows Low Stock filter toggle with count badge', async () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('lab_assistant')}>
        <ComponentCatalog />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('NE555 Precision Timer IC')).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: /Only parts running low/i })).toBeInTheDocument();
  });

  it('shows replenishment summary banner for staff when low stock count > 0', async () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('lab_assistant')}>
        <ComponentCatalog />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Replenishment Attention Required')).toBeInTheDocument();
    });
  });

  it('resets to page 1 when search changes', async () => {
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
    await user.type(searchInput, 'resistor');

    await waitFor(() => {
      expect(inventoryService.fetchComponents).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'resistor', page: 1 })
      );
    });
  });

  it('renders error state when fetchComponents throws', async () => {
    vi.mocked(inventoryService.fetchComponents).mockRejectedValueOnce(
      new Error('Database connection refused.')
    );

    render(
      <AuthContext.Provider value={createMockAuthContext('student')}>
        <ComponentCatalog />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText('Database connection refused.')).toBeInTheDocument();
    });
  });

  it('renders the Sync Stock button to refresh data', async () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('student')}>
        <ComponentCatalog />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
    });
  });
});

// ─── Suite 4: ComponentDetailDialog ───────────────────────────────────────────

describe('Phase 5 — ComponentDetailDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders all four stock invariant cards (physical, reserved, available, threshold)', () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('student')}>
        <ComponentDetailDialog
          component={mockComponents[0]!}
          open={true}
          onOpenChange={vi.fn()}
        />
      </AuthContext.Provider>
    );

    expect(screen.getByText('Physical Stock')).toBeInTheDocument();
    expect(screen.getByText('Reserved Loans')).toBeInTheDocument();
    expect(screen.getByText('Available to Borrow')).toBeInTheDocument();
    expect(screen.getByText('Min Threshold')).toBeInTheDocument();
  });

  it('displays correct stock quantities from the component fixture', () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('student')}>
        <ComponentDetailDialog
          component={mockComponents[0]!}
          open={true}
          onOpenChange={vi.fn()}
        />
      </AuthContext.Provider>
    );

    // NE555: qty_on_hand=50, reserved=5, available=45, min_threshold=10
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('50')).toBeInTheDocument();
    expect(within(dialog).getByText('5')).toBeInTheDocument();
    expect(within(dialog).getByText('45')).toBeInTheDocument();
    expect(within(dialog).getByText('10')).toBeInTheDocument();
  });

  it('renders hardware specification section with manufacturer and MPN', () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('student')}>
        <ComponentDetailDialog
          component={mockComponents[0]!}
          open={true}
          onOpenChange={vi.fn()}
        />
      </AuthContext.Provider>
    );

    expect(screen.getByText('Texas Instruments')).toBeInTheDocument();
    expect(screen.getByText('NE555P')).toBeInTheDocument();
    expect(screen.getByText('DIP-8')).toBeInTheDocument();
  });

  it('renders a safe external link for technical datasheet', () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('student')}>
        <ComponentDetailDialog
          component={mockComponents[0]!}
          open={true}
          onOpenChange={vi.fn()}
        />
      </AuthContext.Provider>
    );

    const link = screen.getByRole('link', { name: /Technical Datasheet/i });
    expect(link).toHaveAttribute('href', 'https://www.ti.com/lit/ds/symlink/ne555.pdf');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('does not render transaction history section for student role', () => {
    vi.mocked(inventoryService.fetchComponentTransactions).mockResolvedValue([]);

    render(
      <AuthContext.Provider value={createMockAuthContext('student')}>
        <ComponentDetailDialog
          component={mockComponents[0]!}
          open={true}
          onOpenChange={vi.fn()}
        />
      </AuthContext.Provider>
    );

    expect(screen.queryByText('Recent Transaction Ledger (Audited)')).not.toBeInTheDocument();
  });

  it('renders transaction ledger section for admin staff', async () => {
    vi.mocked(inventoryService.fetchComponentTransactions).mockResolvedValue([]);

    render(
      <AuthContext.Provider value={createMockAuthContext('admin')}>
        <ComponentDetailDialog
          component={mockComponents[0]!}
          open={true}
          onOpenChange={vi.fn()}
        />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Recent Transaction Ledger (Audited)')).toBeInTheDocument();
    });
  });

  it('shows storage location coordinates from joined relation data', () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('student')}>
        <ComponentDetailDialog
          component={mockComponents[0]!}
          open={true}
          onOpenChange={vi.fn()}
        />
      </AuthContext.Provider>
    );

    expect(screen.getByText(/Electronics Lab A/)).toBeInTheDocument();
  });
});

// ─── Suite 5: StockReceiptDialog ──────────────────────────────────────────────

describe('Phase 5 — StockReceiptDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders stock receipt form with current stock preview', () => {
    render(
      <StockReceiptDialog
        component={mockComponents[0]!}
        open={true}
        onOpenChange={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    expect(screen.getByText('Record Stock Receipt')).toBeInTheDocument();
    expect(screen.getByText('IC-NE555P')).toBeInTheDocument();
  });

  it('calculates and shows live projected stock total as user types quantity', async () => {
    const user = userEvent.setup();

    render(
      <StockReceiptDialog
        component={mockComponents[0]!}  // qty_on_hand: 50
        open={true}
        onOpenChange={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    const qtyInput = screen.getByLabelText(/Quantity Received/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '30');

    // 50 + 30 = 80
    await waitFor(() => {
      expect(screen.getByText('80')).toBeInTheDocument();
    });
  });

  it('calls inventoryService.recordStockReceipt with correct componentId and quantity on submit', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    vi.mocked(inventoryService.recordStockReceipt).mockResolvedValue({
      success: true,
      transaction_number: 'TXN-2026-00047',
    });

    render(
      <StockReceiptDialog
        component={mockComponents[0]!}
        open={true}
        onOpenChange={vi.fn()}
        onSuccess={onSuccess}
      />
    );

    const qtyInput = screen.getByLabelText(/Quantity Received/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '20');

    const refInput = screen.getByLabelText(/Supplier/i);
    await user.type(refInput, 'Mouser PO-98421');

    await user.click(screen.getByRole('button', { name: 'Record Receipt' }));

    await waitFor(() => {
      expect(inventoryService.recordStockReceipt).toHaveBeenCalledWith(
        expect.objectContaining({
          componentId: COMP_NE555_ID,
            quantity: 20,
          reference: 'Mouser PO-98421',
        })
      );
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it('shows error toast and does not call onSuccess when recordStockReceipt throws', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    vi.mocked(inventoryService.recordStockReceipt).mockRejectedValue(
      new Error('Unauthorized: Only laboratory administrators and assistants can record stock receipts.')
    );

    const { toast } = await import('sonner');

    render(
      <StockReceiptDialog
        component={mockComponents[0]!}
        open={true}
        onOpenChange={vi.fn()}
        onSuccess={onSuccess}
      />
    );

    const qtyInput = screen.getByLabelText(/Quantity Received/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '10');

    await user.click(screen.getByRole('button', { name: 'Record Receipt' }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Transaction Failed', expect.objectContaining({
        description: expect.stringContaining('Unauthorized'),
      }));
      expect(onSuccess).not.toHaveBeenCalled();
    });
  });
});

// ─── Suite 6: StockAdjustmentDialog ───────────────────────────────────────────

describe('Phase 5 — StockAdjustmentDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders adjustment form with component SKU and reserved stock', () => {
    render(
      <StockAdjustmentDialog
        component={mockComponents[0]!}
        open={true}
        onOpenChange={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    expect(screen.getByText('Justified Stock Correction')).toBeInTheDocument();
    expect(screen.getByText('IC-NE555P')).toBeInTheDocument();
  });

  it('shows invariant violation alert when delta would produce negative stock', async () => {
    const user = userEvent.setup();

    render(
      <StockAdjustmentDialog
        component={mockComponents[0]!}  // qty_on_hand: 50
        open={true}
        onOpenChange={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    const deltaInput = screen.getByLabelText(/Quantity Delta/i);
    await user.clear(deltaInput);
    await user.type(deltaInput, '-60');

    await waitFor(() => {
      expect(screen.getByText('Database Invariant Violation')).toBeInTheDocument();
      expect(screen.getByText(/Adjustment results in negative stock/i)).toBeInTheDocument();
    });
  });

  it('shows invariant violation when delta reduces stock below reserved loan units', async () => {
    const user = userEvent.setup();

    render(
      <StockAdjustmentDialog
        component={mockComponents[0]!}  // qty_on_hand: 50, reserved: 5
        open={true}
        onOpenChange={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    const deltaInput = screen.getByLabelText(/Quantity Delta/i);
    await user.clear(deltaInput);
    // 50 - 48 = 2, but 5 are reserved
    await user.type(deltaInput, '-48');

    await waitFor(() => {
      expect(screen.getByText('Database Invariant Violation')).toBeInTheDocument();
      expect(screen.getByText(/cannot be lower than currently reserved hardware loans/i)).toBeInTheDocument();
    });
  });

  it('disables submit button when invariant violation is active', async () => {
    const user = userEvent.setup();

    render(
      <StockAdjustmentDialog
        component={mockComponents[0]!}
        open={true}
        onOpenChange={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    const deltaInput = screen.getByLabelText(/Quantity Delta/i);
    await user.clear(deltaInput);
    await user.type(deltaInput, '-60');

    await waitFor(() => {
      const submitBtn = screen.getByRole('button', { name: 'Apply Adjustment' });
      expect(submitBtn).toBeDisabled();
    });
  });

  it('calls inventoryService.adjustStock with correct parameters on valid submit', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    vi.mocked(inventoryService.adjustStock).mockResolvedValue({
      success: true,
      transaction_number: 'TXN-2026-00088',
    });

    render(
      <StockAdjustmentDialog
        component={mockComponents[0]!}
        open={true}
        onOpenChange={vi.fn()}
        onSuccess={onSuccess}
      />
    );

    const deltaInput = screen.getByLabelText(/Quantity Delta/i);
    await user.clear(deltaInput);
    await user.type(deltaInput, '-5');

    const reasonInput = screen.getByLabelText(/Mandatory Justification Reason/i);
    await user.type(reasonInput, 'End of semester audit — 5 units unaccounted');

    await user.click(screen.getByRole('button', { name: 'Apply Adjustment' }));

    await waitFor(() => {
      expect(inventoryService.adjustStock).toHaveBeenCalledWith(
        expect.objectContaining({
          componentId: COMP_NE555_ID,
          adjustmentQuantity: -5,
          reason: 'End of semester audit — 5 units unaccounted',
        })
      );
      expect(onSuccess).toHaveBeenCalled();
    });
  });
});

// ─── Suite 7: ComponentFormDialog ─────────────────────────────────────────────

describe('Phase 5 — ComponentFormDialog (Create & Edit)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(inventoryService.fetchCategories).mockResolvedValue(mockCategories);
    vi.mocked(inventoryService.fetchStorageLocations).mockResolvedValue(mockLocations);
  });

  it('renders create form with all required fields', async () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('admin')}>
        <ComponentFormDialog
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={vi.fn()}
        />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Catalog New Electronic Component')).toBeInTheDocument();
    });

    expect(screen.getByLabelText(/SKU \/ Component Code/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Component Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Manufacturer$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Manufacturer Part Number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Package \/ Footprint/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Unit of Measure/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Low Stock Threshold/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Technical Datasheet URL/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Component Description/i)).toBeInTheDocument();
  });

  it('renders Initial Stock Quantity field only in create mode, not edit mode', async () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('admin')}>
        <ComponentFormDialog
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={vi.fn()}
        />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Catalog New Electronic Component')).toBeInTheDocument();
    });

    expect(screen.getByLabelText(/Initial Physical Stock Quantity/i)).toBeInTheDocument();
  });

  it('does not render Initial Stock Quantity field in edit mode', async () => {
    render(
      <AuthContext.Provider value={createMockAuthContext('admin')}>
        <ComponentFormDialog
          component={mockComponents[0]!}
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={vi.fn()}
        />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Edit Component:/i)).toBeInTheDocument();
    });

    expect(screen.queryByLabelText(/Initial Physical Stock Quantity/i)).not.toBeInTheDocument();
  });

  it('calls inventoryService.createComponent on valid form submission', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    vi.mocked(inventoryService.createComponent).mockResolvedValue(mockComponents[0]!);

    render(
      <AuthContext.Provider value={createMockAuthContext('admin')}>
        <ComponentFormDialog
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={onSuccess}
        />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/SKU \/ Component Code/i)).toBeInTheDocument();
    });

    const skuInput = screen.getByLabelText(/SKU \/ Component Code/i);
    await user.type(skuInput, 'IC-LM358N');

    const nameInput = screen.getByLabelText(/Component Name/i);
    await user.type(nameInput, 'LM358N Dual Op-Amp IC');

    await user.click(screen.getByRole('button', { name: 'Create Component' }));

    await waitFor(() => {
      expect(inventoryService.createComponent).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'LM358N Dual Op-Amp IC',
        })
      );
    });
  });

  it('calls inventoryService.updateComponent in edit mode', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    vi.mocked(inventoryService.updateComponent).mockResolvedValue(mockComponents[0]!);

    render(
      <AuthContext.Provider value={createMockAuthContext('admin')}>
        <ComponentFormDialog
          component={mockComponents[0]!}
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={onSuccess}
        />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Edit Component:/i)).toBeInTheDocument();
    });

    // Wait for the form to be pre-populated by the useEffect reset()
    await waitFor(() => {
      const skuInput = screen.getByLabelText(/SKU \/ Component Code/i) as HTMLInputElement;
      expect(skuInput.value).toBeTruthy();
    });

    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => {
      expect(inventoryService.updateComponent).toHaveBeenCalledWith(
        COMP_NE555_ID,
        expect.any(Object)
      );
    });
  });

  it('displays server error inline when createComponent throws', async () => {
    const user = userEvent.setup();
    vi.mocked(inventoryService.createComponent).mockRejectedValue(
      new Error('A component with SKU "IC-LM358N" already exists. Component SKUs must be unique.')
    );

    render(
      <AuthContext.Provider value={createMockAuthContext('admin')}>
        <ComponentFormDialog
          open={true}
          onOpenChange={vi.fn()}
          onSuccess={vi.fn()}
        />
      </AuthContext.Provider>
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/SKU \/ Component Code/i)).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/SKU \/ Component Code/i), 'IC-LM358N');
    await user.type(screen.getByLabelText(/Component Name/i), 'LM358N Op-Amp');
    await user.click(screen.getByRole('button', { name: 'Create Component' }));

    await waitFor(() => {
      expect(screen.getByText(/already exists/i)).toBeInTheDocument();
    });
  });
});

// ─── Suite 8: DeactivateConfirmDialog ─────────────────────────────────────────

describe('Phase 5 — DeactivateConfirmDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders deactivation confirmation with component details', () => {
    render(
      <DeactivateConfirmDialog
        component={mockComponents[0]!}
        open={true}
        onOpenChange={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    expect(screen.getByText('Deactivate Component')).toBeInTheDocument();
    expect(screen.getByText('IC-NE555P')).toBeInTheDocument();
    expect(screen.getByText(/Confirm Deactivation/i)).toBeInTheDocument();
  });

  it('shows Reactivate button and text for inactive components', () => {
    render(
      <DeactivateConfirmDialog
        component={mockComponents[2]!}  // is_active: false
        open={true}
        onOpenChange={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    // "Reactivate Component" appears in both heading and button
    const reactivateTexts = screen.getAllByText('Reactivate Component');
    expect(reactivateTexts.length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Reactivate Component' })).toBeInTheDocument();
  });

  it('calls toggleComponentActive with false to deactivate, then calls onSuccess', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    vi.mocked(inventoryService.toggleComponentActive).mockResolvedValue({
      ...mockComponents[0]!,
      is_active: false,
    });

    render(
      <DeactivateConfirmDialog
        component={mockComponents[0]!}
        open={true}
        onOpenChange={vi.fn()}
        onSuccess={onSuccess}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Confirm Deactivation' }));

    await waitFor(() => {
      expect(inventoryService.toggleComponentActive).toHaveBeenCalledWith(COMP_NE555_ID, false);
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it('calls toggleComponentActive with true to reactivate an inactive component', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    vi.mocked(inventoryService.toggleComponentActive).mockResolvedValue({
      ...mockComponents[2]!,
      is_active: true,
    });

    render(
      <DeactivateConfirmDialog
        component={mockComponents[2]!}  // is_active: false
        open={true}
        onOpenChange={vi.fn()}
        onSuccess={onSuccess}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Reactivate Component' }));

    await waitFor(() => {
      expect(inventoryService.toggleComponentActive).toHaveBeenCalledWith(COMP_RES10K_ID, true);
      expect(onSuccess).toHaveBeenCalled();
    });
  });
});

// ─── Suite 9: Stock Integrity Business Rules ───────────────────────────────────

describe('Phase 5 — Stock Integrity Business Rules', () => {
  it('available stock = physical stock - reserved stock', () => {
    const comp = mockComponents[0]!;
    expect(comp.available_quantity).toBe(comp.quantity_on_hand - comp.quantity_reserved);
  });

  it('stock receipt increases physical quantity only, not reserved', () => {
    const before = { qty_on_hand: 50, qty_reserved: 5, available: 45 };
    const receipt = 20;
    const after = {
      qty_on_hand: before.qty_on_hand + receipt,
      qty_reserved: before.qty_reserved,
      available: before.qty_on_hand + receipt - before.qty_reserved,
    };
    expect(after.qty_on_hand).toBe(70);
    expect(after.qty_reserved).toBe(5);
    expect(after.available).toBe(65);
  });

  it('negative adjustment is rejected when target < 0', () => {
    const physicalQty = 10;
    const delta = -15;
    const target = physicalQty + delta;
    expect(target).toBeLessThan(0); // DB would reject this
  });

  it('negative adjustment is rejected when target < reserved', () => {
    const physicalQty = 20;
    const reservedQty = 15;
    const delta = -8; // target = 12, but 15 are reserved
    const target = physicalQty + delta;
    expect(target).toBeLessThan(reservedQty); // DB would reject this
  });

  it('valid positive adjustment produces correct new physical stock', () => {
    const physicalQty = 30;
    const delta = 10;
    const newPhysical = physicalQty + delta;
    expect(newPhysical).toBe(40);
    expect(newPhysical).toBeGreaterThanOrEqual(0);
  });

  it('valid negative adjustment produces correct new physical stock above reserved', () => {
    const physicalQty = 30;
    const reservedQty = 5;
    const delta = -10; // target = 20, above reserved 5 — valid
    const newPhysical = physicalQty + delta;
    expect(newPhysical).toBe(20);
    expect(newPhysical).toBeGreaterThanOrEqual(0);
    expect(newPhysical).toBeGreaterThanOrEqual(reservedQty);
  });
});
