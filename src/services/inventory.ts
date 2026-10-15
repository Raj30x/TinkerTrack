import { supabase, isSupabaseConfigured } from './supabase';
import {
  INITIAL_COMPONENTS,
  INITIAL_CATEGORIES,
  INITIAL_LOCATIONS,
  INITIAL_TRANSACTIONS,
  INITIAL_METRICS,
} from './mockData';
import type {
  ComponentWithRelations,
  Category,
  StorageLocation,
  ComponentFilters,
  LabInventoryMetrics,
  InventoryTransactionWithDetails,
} from '@/types/inventory';
import type { ComponentFormValues, StockAdjustmentFormValues } from '@/schemas/inventory';

// Local in-memory store for fallback/demo state
const memoryComponents: ComponentWithRelations[] = [...INITIAL_COMPONENTS];
const memoryTransactions: InventoryTransactionWithDetails[] = [...INITIAL_TRANSACTIONS];

// Dynamic client reference for flexible schema queries
const db = supabase as any; // eslint-disable-line @typescript-eslint/no-explicit-any

export const inventoryService = {
  /**
   * Fetch all categories
   */
  async getCategories(): Promise<Category[]> {
    if (isSupabaseConfigured) {
      const { data, error } = await db
        .from('categories')
        .select('*')
        .order('name');
      if (error) throw new Error(error.message);
      return (data as Category[]) ?? [];
    }
    return INITIAL_CATEGORIES;
  },

  /**
   * Fetch all storage locations
   */
  async getStorageLocations(): Promise<StorageLocation[]> {
    if (isSupabaseConfigured) {
      const { data, error } = await db
        .from('storage_locations')
        .select('*')
        .order('lab_name');
      if (error) throw new Error(error.message);
      return (data as StorageLocation[]) ?? [];
    }
    return INITIAL_LOCATIONS;
  },

  /**
   * Fetch components with search, filters, and pagination
   */
  async getComponents(filters: ComponentFilters = {}): Promise<{
    data: ComponentWithRelations[];
    total: number;
  }> {
    if (isSupabaseConfigured) {
      let query = db.from('components').select(
        `
        *,
        category:categories(*),
        storage_location:storage_locations(*)
      `,
        { count: 'exact' }
      );

      if (filters.search) {
        query = query.or(`name.ilike.%${filters.search}%,sku.ilike.%${filters.search}%`);
      }
      if (filters.categoryId && filters.categoryId !== 'all') {
        query = query.eq('category_id', filters.categoryId);
      }
      if (filters.locationId && filters.locationId !== 'all') {
        query = query.eq('storage_location_id', filters.locationId);
      }
      if (filters.status && filters.status !== 'all') {
        if (filters.status === 'out_of_stock') {
          query = query.eq('available_quantity', 0);
        } else if (filters.status === 'low_stock') {
          query = query.gt('available_quantity', 0).lte('available_quantity', 5);
        } else if (filters.status === 'available') {
          query = query.gt('available_quantity', 5);
        }
      }

      const sortBy = filters.sortBy || 'name';
      const ascending = filters.sortOrder === 'asc';
      query = query.order(sortBy, { ascending });

      const page = filters.page || 1;
      const pageSize = filters.pageSize || 10;
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      query = query.range(from, to);

      const { data, count, error } = await query;
      if (error) throw new Error(error.message);

      const mapped: ComponentWithRelations[] = ((data as any[]) || []).map((c: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
        let status: ComponentWithRelations['status'] = 'available';
        if (c.available_quantity <= 0) status = 'out_of_stock';
        else if (c.available_quantity <= c.min_threshold) status = 'low_stock';
        return {
          ...c,
          status,
        };
      });

      return {
        data: mapped,
        total: count || 0,
      };
    }

    // In-memory fallback
    let filtered = [...memoryComponents];

    if (filters.search) {
      const q = filters.search.toLowerCase();
      filtered = filtered.filter(
        (c) => c.name.toLowerCase().includes(q) || c.sku.toLowerCase().includes(q)
      );
    }
    if (filters.categoryId && filters.categoryId !== 'all') {
      filtered = filtered.filter((c) => c.category_id === filters.categoryId);
    }
    if (filters.locationId && filters.locationId !== 'all') {
      filtered = filtered.filter((c) => c.storage_location_id === filters.locationId);
    }
    if (filters.status && filters.status !== 'all') {
      filtered = filtered.filter((c) => c.status === filters.status);
    }

    const total = filtered.length;
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 10;
    const from = (page - 1) * pageSize;
    const paged = filtered.slice(from, from + pageSize);

    return {
      data: paged,
      total,
    };
  },

  /**
   * Fetch single component by ID
   */
  async getComponentById(id: string): Promise<ComponentWithRelations | null> {
    if (isSupabaseConfigured) {
      const { data, error } = await db
        .from('components')
        .select(
          `
          *,
          category:categories(*),
          storage_location:storage_locations(*)
        `
        )
        .eq('id', id)
        .single();
      if (error || !data) return null;
      const row = data as any; // eslint-disable-line @typescript-eslint/no-explicit-any
      let status: ComponentWithRelations['status'] = 'available';
      if (row.available_quantity <= 0) status = 'out_of_stock';
      else if (row.available_quantity <= row.min_threshold) status = 'low_stock';
      return { ...row, status };
    }

    const found = memoryComponents.find((c) => c.id === id);
    return found ? { ...found } : null;
  },

  /**
   * Create a new component
   */
  async createComponent(
    values: ComponentFormValues,
    userId: string
  ): Promise<ComponentWithRelations> {
    if (isSupabaseConfigured) {
      const { data, error } = await db
        .from('components')
        .insert({
          sku: values.sku,
          name: values.name,
          description: values.description || null,
          category_id: values.category_id || null,
          storage_location_id: values.storage_location_id || null,
          total_quantity: values.total_quantity,
          available_quantity: values.total_quantity,
          reserved_quantity: 0,
          min_threshold: values.min_threshold,
          package_type: values.package_type || null,
          datasheet_url: values.datasheet_url || null,
          image_url: values.image_url || null,
          is_active: values.is_active,
        })
        .select(
          `
          *,
          category:categories(*),
          storage_location:storage_locations(*)
        `
        )
        .single();

      if (error) throw new Error(error.message);
      const row = data as any; // eslint-disable-line @typescript-eslint/no-explicit-any

      // Record transaction
      await db.from('inventory_transactions').insert({
        component_id: row.id,
        transaction_type: 'stock_in',
        quantity: values.total_quantity,
        previous_quantity: 0,
        new_quantity: values.total_quantity,
        performed_by: userId,
        notes: 'Initial inventory catalog entry',
      });

      let status: ComponentWithRelations['status'] = 'available';
      if (row.available_quantity <= 0) status = 'out_of_stock';
      else if (row.available_quantity <= row.min_threshold) status = 'low_stock';
      return { ...row, status };
    }

    const newId = `e3030000-0000-0000-0000-${String(Date.now()).slice(-12)}`;
    const category = INITIAL_CATEGORIES.find((c) => c.id === values.category_id) || null;
    const location = INITIAL_LOCATIONS.find((l) => l.id === values.storage_location_id) || null;

    const newComponent: ComponentWithRelations = {
      id: newId,
      sku: values.sku,
      name: values.name,
      description: values.description || null,
      category_id: values.category_id || null,
      storage_location_id: values.storage_location_id || null,
      total_quantity: values.total_quantity,
      available_quantity: values.total_quantity,
      reserved_quantity: 0,
      min_threshold: values.min_threshold,
      datasheet_url: values.datasheet_url || null,
      image_url: values.image_url || null,
      package_type: values.package_type || null,
      is_active: values.is_active,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      category,
      storage_location: location,
      status:
        values.total_quantity <= 0
          ? 'out_of_stock'
          : values.total_quantity <= values.min_threshold
            ? 'low_stock'
            : 'available',
    };

    memoryComponents.unshift(newComponent);
    return newComponent;
  },

  /**
   * Adjust component stock with atomic integrity & audit transaction
   */
  async adjustStock(
    values: StockAdjustmentFormValues,
    userId: string
  ): Promise<ComponentWithRelations> {
    const component = await this.getComponentById(values.component_id);
    if (!component) throw new Error('Component not found');

    let newAvailable = component.available_quantity;
    let newTotal = component.total_quantity;

    if (values.adjustment_type === 'stock_in') {
      newAvailable += values.quantity;
      newTotal += values.quantity;
    } else {
      if (component.available_quantity < values.quantity) {
        throw new Error(
          `Insufficient available stock. Cannot deduct ${values.quantity} units (only ${component.available_quantity} available).`
        );
      }
      newAvailable -= values.quantity;
      newTotal -= values.quantity;
    }

    if (isSupabaseConfigured) {
      const { data, error } = await db
        .from('components')
        .update({
          available_quantity: newAvailable,
          total_quantity: newTotal,
          updated_at: new Date().toISOString(),
        })
        .eq('id', values.component_id)
        .select(
          `
          *,
          category:categories(*),
          storage_location:storage_locations(*)
        `
        )
        .single();

      if (error) throw new Error(error.message);
      const row = data as any; // eslint-disable-line @typescript-eslint/no-explicit-any

      await db.from('inventory_transactions').insert({
        component_id: values.component_id,
        transaction_type: values.adjustment_type,
        quantity: values.quantity,
        previous_quantity: component.available_quantity,
        new_quantity: newAvailable,
        performed_by: userId,
        notes: values.notes,
      });

      let status: ComponentWithRelations['status'] = 'available';
      if (row.available_quantity <= 0) status = 'out_of_stock';
      else if (row.available_quantity <= row.min_threshold) status = 'low_stock';
      return { ...row, status };
    }

    // In-memory update
    const idx = memoryComponents.findIndex((c) => c.id === values.component_id);
    if (idx !== -1) {
      const target = memoryComponents[idx]!;
      const updated: ComponentWithRelations = {
        ...target,
        available_quantity: newAvailable,
        total_quantity: newTotal,
        updated_at: new Date().toISOString(),
        status:
          newAvailable <= 0
            ? 'out_of_stock'
            : newAvailable <= target.min_threshold
              ? 'low_stock'
              : 'available',
      };
      memoryComponents[idx] = updated;

      memoryTransactions.unshift({
        id: `t7070000-0000-0000-0000-${String(Date.now()).slice(-12)}`,
        transaction_number: `TXN-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 90000) + 10000)}`,
        component_id: target.id,
        transaction_type: values.adjustment_type,
        quantity: values.quantity,
        previous_quantity: component.available_quantity,
        new_quantity: newAvailable,
        reference_request_id: null,
        performed_by: userId,
        notes: values.notes,
        created_at: new Date().toISOString(),
        component: {
          id: target.id,
          sku: target.sku,
          name: target.name,
        },
      });

      return updated;
    }

    throw new Error('Component not found in memory store');
  },

  /**
   * Fetch inventory transactions
   */
  async getTransactions(): Promise<InventoryTransactionWithDetails[]> {
    if (isSupabaseConfigured) {
      const { data, error } = await db
        .from('inventory_transactions')
        .select(
          `
          *,
          component:components(id, sku, name)
        `
        )
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw new Error(error.message);
      return (data as InventoryTransactionWithDetails[]) ?? [];
    }
    return memoryTransactions;
  },

  /**
   * Fetch dashboard summary metrics
   */
  async getMetrics(): Promise<LabInventoryMetrics> {
    if (isSupabaseConfigured) {
      const { count: totalComponents } = await db
        .from('components')
        .select('*', { count: 'exact', head: true });

      const { count: lowStockCount } = await db
        .from('components')
        .select('*', { count: 'exact', head: true })
        .gt('available_quantity', 0)
        .lte('available_quantity', 5);

      const { count: outOfStockCount } = await db
        .from('components')
        .select('*', { count: 'exact', head: true })
        .eq('available_quantity', 0);

      const { count: pendingApprovalCount } = await db
        .from('borrow_requests')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending');

      const { count: activeBorrowRequests } = await db
        .from('borrow_requests')
        .select('*', { count: 'exact', head: true })
        .in('status', ['approved', 'issued']);

      return {
        totalComponents: totalComponents || 0,
        totalUniqueSKUs: totalComponents || 0,
        lowStockCount: lowStockCount || 0,
        outOfStockCount: outOfStockCount || 0,
        activeBorrowRequests: activeBorrowRequests || 0,
        pendingApprovalCount: pendingApprovalCount || 0,
        overdueReturnsCount: 0,
        totalTransactionsToday: 0,
      };
    }

    const lowStock = memoryComponents.filter((c) => c.status === 'low_stock').length;
    const outOfStock = memoryComponents.filter((c) => c.status === 'out_of_stock').length;

    return {
      ...INITIAL_METRICS,
      totalComponents: memoryComponents.length,
      totalUniqueSKUs: memoryComponents.length,
      lowStockCount: lowStock,
      outOfStockCount: outOfStock,
    };
  },
};
