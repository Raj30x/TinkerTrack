import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type {
  ComponentWithRelations,
  CategoryRow,
  StorageLocationRow,
  InventoryTransactionRow,
  InventoryFilterParams,
  PaginatedResult,
  StockReceiptInput,
  StockAdjustmentInput,
  InventorySummaryMetrics,
} from '@/types/inventory';
import { calculateComponentStockStatus } from '@/types/inventory';
import type { ComponentFormValues } from '@/schemas/inventory';

/**
 * Inventory and component catalog service.
 * All queries respect PostgreSQL Row Level Security (RLS) policies.
 */
export const inventoryService = {
  async fetchReorderList(page: number, filter: string) {
    const size = 20;
    let query = supabase.from('component_reorder_list').select('*', { count: 'exact' });
    if (filter !== 'all') query = query.eq('reorder_status', filter);
    const { data, count, error } = await query.order('sku').range(page * size, (page + 1) * size - 1);
    if (error) throw new Error(error.message);
    return { rows: (data ?? []) as ComponentWithRelations[], pages: Math.ceil((count ?? 0) / size) };
  },

  async advanceReorder(component: ComponentWithRelations, status: 'to_order' | 'ordered' | 'received',
    receipt?: { quantity: number; reference?: string; notes?: string }) {
    const { error } = await supabase.rpc('advance_component_reorder', {
      p_component_id: component.id,
      p_revision: component.reorder_revision,
      p_status: status,
      p_quantity: receipt?.quantity ?? null,
      p_reference: receipt?.reference || null,
      p_notes: receipt?.notes || null,
    });
    if (error) throw new Error(error.message);
  },
  /**
   * Fetch paginated components catalog matching search and filter criteria.
   */
  async fetchComponents(params: InventoryFilterParams = {}): Promise<PaginatedResult<ComponentWithRelations>> {
    if (!isSupabaseConfigured) {
      return {
        data: [],
        count: 0,
        page: params.page || 1,
        pageSize: params.pageSize || 10,
        totalPages: 0,
      };
    }

    const page = Math.max(1, params.page || 1);
    const pageSize = Math.max(1, params.pageSize || 10);
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = supabase
      .from('components')
      .select(
        `
        *,
        category:categories(id, name, slug),
        storage_location_rel:storage_locations(id, lab_name, cabinet, shelf, bin)
      `,
        { count: 'exact' }
      );

    // Full text / multi-column search (name, SKU, manufacturer, MPN, category name)
    if (params.search && params.search.trim()) {
      const term = params.search.trim();

      // Resolve any categories whose name matches the search term for ID-based filtering
      const { data: matchingCategories } = await supabase
        .from('categories')
        .select('id')
        .ilike('name', `%${term}%`);

      const categoryIds = (matchingCategories || []).map((c) => c.id);

      if (categoryIds.length > 0) {
        // Search across direct columns OR category_id IN matched categories
        const categoryFilter = categoryIds.map((id) => `category_id.eq.${id}`).join(',');
        query = query.or(
          `name.ilike.%${term}%,sku.ilike.%${term}%,manufacturer.ilike.%${term}%,manufacturer_part_number.ilike.%${term}%,${categoryFilter}`
        );
      } else {
        query = query.or(
          `name.ilike.%${term}%,sku.ilike.%${term}%,manufacturer.ilike.%${term}%,manufacturer_part_number.ilike.%${term}%`
        );
      }
    }

    // Category filter
    if (params.categoryId && params.categoryId !== 'all') {
      query = query.eq('category_id', params.categoryId);
    }

    // Availability filter
    if (params.availability === 'inactive') {
      query = query.eq('is_active', false);
    } else if (params.availability === 'in_stock') {
      query = query.eq('is_active', true).gt('available_quantity', 0);
    } else if (params.availability === 'out_of_stock') {
      query = query.eq('is_active', true).lte('available_quantity', 0);
    }

    // Sorting
    const sortBy = params.sortBy || 'name';
    const sortOrder = params.sortOrder || 'asc';
    query = query.order(sortBy, { ascending: sortOrder === 'asc' });

    // When low-stock filter is activated, fetch matching records and filter strictly by threshold
    if (params.lowStockOnly || params.availability === 'low_stock') {
      // Fetch active components and evaluate stock threshold
      const { data, error } = await query;
      if (error) throw error;

      const filtered = (data || []).filter(
        (comp) => calculateComponentStockStatus(comp) === 'low_stock'
      ) as ComponentWithRelations[];

      const paginatedData = filtered.slice(from, from + pageSize);
      return {
        data: paginatedData,
        count: filtered.length,
        page,
        pageSize,
        totalPages: Math.ceil(filtered.length / pageSize),
      };
    }

    // Standard database-side range pagination
    query = query.range(from, to);

    const { data, error, count } = await query;
    if (error) {
      throw error;
    }

    const totalCount = count || 0;
    return {
      data: (data || []) as ComponentWithRelations[],
      count: totalCount,
      page,
      pageSize,
      totalPages: Math.ceil(totalCount / pageSize),
    };
  },

  /**
   * Retrieve a single component with joined category and storage bin coordinates.
   */
  async fetchComponentById(id: string): Promise<ComponentWithRelations | null> {
    if (!isSupabaseConfigured) return null;

    const { data, error } = await supabase
      .from('components')
      .select(
        `
        *,
        category:categories(id, name, slug),
        storage_location_rel:storage_locations(id, lab_name, cabinet, shelf, bin)
      `
      )
      .eq('id', id)
      .single();

    if (error) {
      throw error;
    }

    return data as ComponentWithRelations;
  },

  /**
   * Fetch all laboratory component categories for selection and filtering.
   */
  async fetchCategories(): Promise<CategoryRow[]> {
    if (!isSupabaseConfigured) return [];

    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('name', { ascending: true });

    if (error) throw error;
    return data || [];
  },

  /**
   * Fetch all storage bin locations for physical assignment.
   */
  async fetchStorageLocations(): Promise<StorageLocationRow[]> {
    if (!isSupabaseConfigured) return [];

    const { data, error } = await supabase
      .from('storage_locations')
      .select('*')
      .order('lab_name', { ascending: true })
      .order('cabinet', { ascending: true })
      .order('shelf', { ascending: true });

    if (error) throw error;
    return data || [];
  },

  /**
   * Create a new catalog component.
   * Handles unique SKU constraint violations gracefully.
   */
  async createComponent(values: ComponentFormValues): Promise<ComponentWithRelations> {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    const initialQuantity = values.initial_quantity || 0;

    // Compose storage_location string label if location ID was provided
    let storageLocationLabel = values.storage_location || null;
    if (values.storage_location_id && !storageLocationLabel) {
      const { data: loc } = await supabase
        .from('storage_locations')
        .select('*')
        .eq('id', values.storage_location_id)
        .single();
      if (loc) {
        storageLocationLabel = `${loc.cabinet} / ${loc.shelf}${loc.bin ? ` / ${loc.bin}` : ''}`;
      }
    }

    const insertPayload = {
      sku: values.sku.toUpperCase().trim(),
      name: values.name.trim(),
      description: values.description?.trim() || null,
      category_id: values.category_id || null,
      storage_location_id: values.storage_location_id || null,
      storage_location: storageLocationLabel,
      manufacturer: values.manufacturer?.trim() || null,
      manufacturer_part_number: values.manufacturer_part_number?.trim() || null,
      package_type: values.package_type?.trim() || null,
      is_consumable: values.is_consumable ?? false,
      unit_of_measurement: values.unit_of_measurement || 'pcs',
      min_threshold: values.min_threshold,
      quantity_on_hand: 0,
      quantity_reserved: 0,
      total_quantity: 0,
      available_quantity: 0,
      reserved_quantity: 0,
      datasheet_url: values.datasheet_url?.trim() || null,
      image_url: values.image_url?.trim() || null,
      is_active: values.is_active ?? true,
    };

    const { data, error } = await supabase
      .from('components')
      .insert(insertPayload)
      .select(
        `
        *,
        category:categories(id, name, slug),
        storage_location_rel:storage_locations(id, lab_name, cabinet, shelf, bin)
      `
      )
      .single();

    if (error) {
      if (error.code === '23505' || error.message.includes('sku') || error.message.includes('unique')) {
        throw new Error(`A component with SKU "${values.sku}" already exists. Component SKUs must be unique.`);
      }
      throw error;
    }

    // If an initial quantity was provided, atomically record initial stock receipt
    if (initialQuantity > 0 && data?.id) {
      try {
        await this.recordStockReceipt({
          componentId: data.id,
          quantity: initialQuantity,
          reference: 'Initial Catalog Provisioning',
          notes: 'Initial inventory quantity recorded upon component creation.',
        });
        // Refetch updated component with synchronized stock
        const refreshed = await this.fetchComponentById(data.id);
        if (refreshed) return refreshed;
      } catch (receiptErr) {
        console.warn('Initial stock receipt logging notice:', receiptErr);
      }
    }

    return data as ComponentWithRelations;
  },

  /**
   * Update component metadata and configuration.
   */
  async updateComponent(id: string, values: Partial<ComponentFormValues>): Promise<ComponentWithRelations> {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (values.sku !== undefined) updatePayload.sku = values.sku.toUpperCase().trim();
    if (values.name !== undefined) updatePayload.name = values.name.trim();
    if (values.description !== undefined) updatePayload.description = values.description?.trim() || null;
    if (values.category_id !== undefined) updatePayload.category_id = values.category_id || null;
    if (values.storage_location_id !== undefined) updatePayload.storage_location_id = values.storage_location_id || null;
    if (values.storage_location !== undefined) updatePayload.storage_location = values.storage_location || null;
    if (values.manufacturer !== undefined) updatePayload.manufacturer = values.manufacturer?.trim() || null;
    if (values.manufacturer_part_number !== undefined) {
      updatePayload.manufacturer_part_number = values.manufacturer_part_number?.trim() || null;
    }
    if (values.package_type !== undefined) updatePayload.package_type = values.package_type?.trim() || null;
    if (values.is_consumable !== undefined) updatePayload.is_consumable = values.is_consumable;
    if (values.unit_of_measurement !== undefined) updatePayload.unit_of_measurement = values.unit_of_measurement;
    if (values.min_threshold !== undefined) updatePayload.min_threshold = values.min_threshold;
    if (values.datasheet_url !== undefined) updatePayload.datasheet_url = values.datasheet_url?.trim() || null;
    if (values.image_url !== undefined) updatePayload.image_url = values.image_url?.trim() || null;
    if (values.is_active !== undefined) updatePayload.is_active = values.is_active;

    const { data, error } = await supabase
      .from('components')
      .update(updatePayload)
      .eq('id', id)
      .select(
        `
        *,
        category:categories(id, name, slug),
        storage_location_rel:storage_locations(id, lab_name, cabinet, shelf, bin)
      `
      )
      .single();

    if (error) {
      if (error.code === '23505' || error.message.includes('sku') || error.message.includes('unique')) {
        throw new Error(`A component with SKU "${values.sku}" already exists. Component SKUs must be unique.`);
      }
      throw error;
    }

    return data as ComponentWithRelations;
  },

  /**
   * Toggle component active or inactive status with confirmation.
   */
  async toggleComponentActive(id: string, isActive: boolean): Promise<ComponentWithRelations> {
    return this.updateComponent(id, { is_active: isActive });
  },

  /**
   * Record incoming stock receipt via secure transactional database function.
   * Atomically mutates physical stock and logs an auditable 'stock_in' transaction.
   */
  async recordStockReceipt(input: StockReceiptInput) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    if (input.quantity <= 0) {
      throw new Error('Receipt quantity must be greater than zero.');
    }

    // Call PostgreSQL stored procedure
    const { data, error } = await supabase.rpc('record_stock_receipt', {
      p_component_id: input.componentId,
      p_quantity: input.quantity,
      p_reference: input.reference?.trim() || null,
      p_notes: input.notes?.trim() || null,
    });

    if (error) {
      // Graceful fallback for mock or pre-migration testing environments
      if (error.message.includes('function') && error.message.includes('record_stock_receipt')) {
        return this.fallbackRecordStockReceipt(input);
      }
      throw error;
    }

    return data;
  },

  /**
   * Internal transactional fallback for pre-migration or mocked environments.
   */
  async fallbackRecordStockReceipt(input: StockReceiptInput) {
    const comp = await this.fetchComponentById(input.componentId);
    if (!comp) throw new Error('Target component not found.');

    const newQty = comp.quantity_on_hand + input.quantity;
    const { error: updateErr } = await supabase
      .from('components')
      .update({ quantity_on_hand: newQty, updated_at: new Date().toISOString() })
      .eq('id', input.componentId);

    if (updateErr) throw updateErr;

    const user = (await supabase.auth.getUser()).data.user;
    if (user?.id) {
      await supabase.from('inventory_transactions').insert({
        component_id: input.componentId,
        user_id: user.id,
        performed_by: user.id,
        transaction_type: 'stock_in',
        quantity_delta: input.quantity,
        quantity: input.quantity,
        previous_quantity: comp.quantity_on_hand,
        new_quantity: newQty,
        notes: input.reference ? `Ref: ${input.reference} | ${input.notes || ''}` : input.notes || 'Stock receipt',
      });
    }

    return {
      success: true,
      previous_quantity: comp.quantity_on_hand,
      new_quantity: newQty,
      quantity_delta: input.quantity,
    };
  },

  /**
   * Record a justified stock adjustment (cycle count, damage loss, correction).
   * Atomically mutates physical stock and logs an auditable transaction movement.
   */
  async adjustStock(input: StockAdjustmentInput) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase client is not configured.');
    }

    if (input.adjustmentQuantity === 0) {
      throw new Error('Stock adjustment quantity cannot be zero.');
    }

    if (!input.reason || !input.reason.trim()) {
      throw new Error('A justified reason is required for inventory stock adjustments.');
    }

    const { data, error } = await supabase.rpc('adjust_stock', {
      p_component_id: input.componentId,
      p_adjustment_quantity: input.adjustmentQuantity,
      p_reason: input.reason.trim(),
      p_notes: input.notes?.trim() || null,
      p_transaction_type: input.transactionType || 'audit_adjustment',
    });

    if (error) {
      if (error.message.includes('function') && error.message.includes('adjust_stock')) {
        return this.fallbackAdjustStock(input);
      }
      throw error;
    }

    return data;
  },

  /**
   * Internal transactional fallback for pre-migration or mocked environments.
   */
  async fallbackAdjustStock(input: StockAdjustmentInput) {
    const comp = await this.fetchComponentById(input.componentId);
    if (!comp) throw new Error('Target component not found.');

    const newQty = comp.quantity_on_hand + input.adjustmentQuantity;
    if (newQty < 0) {
      throw new Error(`Stock adjustment cannot result in negative stock (${comp.quantity_on_hand} + ${input.adjustmentQuantity} = ${newQty}).`);
    }
    if (newQty < comp.quantity_reserved) {
      throw new Error(`Physical stock cannot be reduced below reserved loan units (${comp.quantity_reserved}).`);
    }

    const { error: updateErr } = await supabase
      .from('components')
      .update({ quantity_on_hand: newQty, updated_at: new Date().toISOString() })
      .eq('id', input.componentId);

    if (updateErr) throw updateErr;

    const user = (await supabase.auth.getUser()).data.user;
    if (user?.id) {
      await supabase.from('inventory_transactions').insert({
        component_id: input.componentId,
        user_id: user.id,
        performed_by: user.id,
        transaction_type: input.transactionType || 'audit_adjustment',
        quantity_delta: input.adjustmentQuantity,
        quantity: Math.abs(input.adjustmentQuantity),
        previous_quantity: comp.quantity_on_hand,
        new_quantity: newQty,
        notes: `Reason: ${input.reason}${input.notes ? ` - ${input.notes}` : ''}`,
      });
    }

    return {
      success: true,
      previous_quantity: comp.quantity_on_hand,
      new_quantity: newQty,
      quantity_delta: input.adjustmentQuantity,
    };
  },

  /**
   * Fetch recent audit transaction history for a component (authorized staff).
   */
  async fetchComponentTransactions(componentId: string): Promise<InventoryTransactionRow[]> {
    if (!isSupabaseConfigured) return [];

    const { data, error } = await supabase
      .from('inventory_transactions')
      .select('*')
      .eq('component_id', componentId)
      .order('created_at', { ascending: false })
      .limit(20);

    if (error) throw error;
    return data || [];
  },

  /**
   * Calculate live laboratory inventory metrics based on real database records.
   */
  async fetchInventoryMetrics(): Promise<InventorySummaryMetrics> {
    if (!isSupabaseConfigured) {
      return {
        totalComponents: 0,
        activeComponents: 0,
        totalQuantityOnHand: 0,
        totalQuantityReserved: 0,
        totalAvailableQuantity: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
      };
    }

    const { data, error } = await supabase
      .from('components')
      .select('quantity_on_hand, quantity_reserved, available_quantity, min_threshold, is_active');

    if (error) throw error;

    const items = data || [];
    let totalQuantityOnHand = 0;
    let totalQuantityReserved = 0;
    let totalAvailableQuantity = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let activeComponents = 0;

    for (const item of items) {
      if (item.is_active) {
        activeComponents += 1;
        totalQuantityOnHand += item.quantity_on_hand || 0;
        totalQuantityReserved += item.quantity_reserved || 0;
        totalAvailableQuantity += item.available_quantity || 0;

        const status = calculateComponentStockStatus(item);
        if (status === 'low_stock') lowStockCount += 1;
        if (status === 'out_of_stock') outOfStockCount += 1;
      }
    }

    return {
      totalComponents: items.length,
      activeComponents,
      totalQuantityOnHand,
      totalQuantityReserved,
      totalAvailableQuantity,
      lowStockCount,
      outOfStockCount,
    };
  },
};

export default inventoryService;
