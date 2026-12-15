import { borrowingService } from '@/services/borrowing';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Sidebar } from '@/components/layout/Sidebar';
import { DashboardPage } from '@/pages/DashboardPage';
import { ComponentCatalog } from '@/features/inventory/ComponentCatalog';
import { BorrowingModule } from '@/features/borrowing/BorrowingModule';
import { AuthContext, type AuthContextType } from '@/features/auth/context';
import type { UserProfile, UserRole } from '@/types';

// Mock services
vi.mock('@/services/inventory', () => ({
  inventoryService: {
    fetchComponents: vi.fn().mockResolvedValue({ data: [], count: 0, page: 1, pageSize: 10, totalPages: 0 }),
    fetchCategories: vi.fn().mockResolvedValue([]),
    fetchStorageLocations: vi.fn().mockResolvedValue([]),
    fetchInventoryMetrics: vi.fn().mockResolvedValue({
      totalComponents: 0,
      activeComponents: 0,
      totalQuantityOnHand: 0,
      totalQuantityReserved: 0,
      totalAvailableQuantity: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
    }),
  },
}));

vi.mock('@/services/borrowing', () => ({
  borrowingService: {
    fetchBorrowRequests: vi.fn().mockResolvedValue({
      data: [],
      count: 0,
      page: 1,
      pageSize: 15,
      totalPages: 0,
    }),
  },
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

function createMockAuth(role: UserRole = 'student'): AuthContextType {
  const user: UserProfile = {
    id: `usr-${role}-01`,
    email: `${role}@university.edu`,
    full_name: `${role.toUpperCase()} User`,
    role,
    department: 'Electronics Engineering',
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

describe('Role-Based Strict Visibility Across Modules', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Sidebar Navigation Visibility', () => {
    it('regular users (student role) only see authorized links, hiding User Management and Reports', () => {
      render(
        <AuthContext.Provider value={createMockAuth('student')}>
          <MemoryRouter>
            <Sidebar />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      // Permitted links
      expect(screen.getByText('Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Component Inventory')).toBeInTheDocument();
      expect(screen.getByText('Borrowing Requests')).toBeInTheDocument();

      // STRICTLY HIDDEN from regular users
      expect(screen.queryByText('User Management')).not.toBeInTheDocument();
      expect(screen.queryByText('Reports & Audit')).not.toBeInTheDocument();
    });

    it('lab assistants see Reports & Audit, but NOT User Management', () => {
      render(
        <AuthContext.Provider value={createMockAuth('lab_assistant')}>
          <MemoryRouter>
            <Sidebar />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      expect(screen.getByText('Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Component Inventory')).toBeInTheDocument();
      expect(screen.getByText('Borrowing Requests')).toBeInTheDocument();
      expect(screen.getByText('Reports & Audit')).toBeInTheDocument();

      // Admin-only: strictly hidden from lab assistants
      expect(screen.queryByText('User Management')).not.toBeInTheDocument();
    });

    it('administrators see all 5 navigation links including User Management', () => {
      render(
        <AuthContext.Provider value={createMockAuth('admin')}>
          <MemoryRouter>
            <Sidebar />
          </MemoryRouter>
        </AuthContext.Provider>
      );

      expect(screen.getByText('Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Component Inventory')).toBeInTheDocument();
      expect(screen.getByText('Borrowing Requests')).toBeInTheDocument();
      expect(screen.getByText('User Management')).toBeInTheDocument();
      expect(screen.getByText('Reports & Audit')).toBeInTheDocument();
    });
  });

  describe('Dashboard and navigation by role', () => {
    it('students see their borrowing workspace and authorized navigation', () => {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      render(
        <QueryClientProvider client={qc}>
          <AuthContext.Provider value={createMockAuth('student')}>
            <MemoryRouter>
              <Sidebar />
              <DashboardPage />
            </MemoryRouter>
          </AuthContext.Provider>
        </QueryClientProvider>
      );

      // Permitted modules
      expect(screen.getByText('Component Inventory')).toBeInTheDocument();
      expect(screen.getByText('Borrowing Requests')).toBeInTheDocument();
      expect(screen.getByText('Borrowing procedure')).toBeInTheDocument();

      // STRICTLY HIDDEN from non-staff / non-admin
      expect(screen.queryByText('User Management')).not.toBeInTheDocument();
      expect(screen.queryByText('Reports & Audit')).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Stock activity' })).not.toBeInTheDocument();
    });

    it('administrators see the lab overview and management links', () => {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      render(
        <QueryClientProvider client={qc}>
          <AuthContext.Provider value={createMockAuth('admin')}>
            <MemoryRouter>
              <Sidebar />
              <DashboardPage />
            </MemoryRouter>
          </AuthContext.Provider>
        </QueryClientProvider>
      );

      expect(screen.getByText('Component Inventory')).toBeInTheDocument();
      expect(screen.getByText('Borrowing Requests')).toBeInTheDocument();
      expect(screen.getByText('User Management')).toBeInTheDocument();
      expect(screen.getByText('Reports & Audit')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Stock activity' })).toBeInTheDocument();
    });
  });

  describe('Inventory Modification Actions', () => {
    it('regular users cannot see Add Component, Receive Stock, or Adjust Stock buttons', async () => {
      render(
        <AuthContext.Provider value={createMockAuth('student')}>
          <ComponentCatalog />
        </AuthContext.Provider>
      );

      await waitFor(() => {
        expect(screen.getByText('Component Inventory Catalog')).toBeInTheDocument();
      });

      expect(screen.queryByText('Add Component')).not.toBeInTheDocument();
      expect(screen.queryByTitle('Record Stock Receipt')).not.toBeInTheDocument();
      expect(screen.queryByTitle('Justified Stock Adjustment')).not.toBeInTheDocument();
      expect(screen.queryByTitle('Edit Component')).not.toBeInTheDocument();
    });
  });

  describe('Borrowing Workflow Role Views', () => {
    it('regular users see My Requests view with New Request button and no staff review tabs', async () => {
      render(
        <AuthContext.Provider value={createMockAuth('student')}>
          <BorrowingModule />
        </AuthContext.Provider>
      );

      await waitFor(() => {
        expect(screen.getByText('My Requests')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /New Request/i })).toBeInTheDocument();
      });

      // Staff queue tabs must NOT be present
      expect(screen.queryByRole('tab', { name: /Pending/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('tab', { name: /On Loan/i })).not.toBeInTheDocument();
    });

    it('searches the return queue and clears both filters', async () => {
      const user = userEvent.setup();
      render(<AuthContext.Provider value={createMockAuth('lab_assistant')}><BorrowingModule /></AuthContext.Provider>);
      await user.click(screen.getByRole('tab', { name: 'On Loan' }));
      await user.type(screen.getByRole('searchbox', { name: 'Find a borrower' }), 'ECE-123');
      await waitFor(() => expect(borrowingService.fetchBorrowRequests).toHaveBeenLastCalledWith(
        expect.objectContaining({ borrowerSearch: 'ECE-123', statusFilter: 'on_loan', page: 1 })
      ));
      await user.click(screen.getByRole('button', { name: 'Clear filters' }));
      await waitFor(() => expect(borrowingService.fetchBorrowRequests).toHaveBeenLastCalledWith(
        expect.objectContaining({ borrowerSearch: '', statusFilter: 'all', page: 1 })
      ));
    });

    it('staff members see review queue tabs and no student New Request button', async () => {
      render(
        <AuthContext.Provider value={createMockAuth('lab_assistant')}>
          <BorrowingModule />
        </AuthContext.Provider>
      );

      await waitFor(() => {
        expect(screen.getByText('Borrowing Requests')).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: /Pending/i })).toBeInTheDocument();
      });

      // Student submission button hidden from staff view
      expect(screen.queryByRole('button', { name: /New Request/i })).not.toBeInTheDocument();
    });
  });
});
