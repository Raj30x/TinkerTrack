import { describe, it, expect } from 'vitest';
import { inventoryService } from '@/services/inventory';
import { borrowingService } from '@/services/borrowing';

describe('Inventory Service Data Integrity', () => {
  it('retrieves default categories and locations', async () => {
    const categories = await inventoryService.getCategories();
    expect(categories.length).toBeGreaterThan(0);
    expect(categories[0]?.name).toBeDefined();

    const locations = await inventoryService.getStorageLocations();
    expect(locations.length).toBeGreaterThan(0);
  });

  it('retrieves components with pagination and relations', async () => {
    const res = await inventoryService.getComponents({ pageSize: 5 });
    expect(res.data.length).toBeGreaterThan(0);
    expect(res.total).toBeGreaterThan(0);
    expect(res.data[0]?.sku).toBeDefined();
    expect(res.data[0]?.status).toBeDefined();
  });

  it('prevents deducting more stock than available (negative stock prevention)', async () => {
    const res = await inventoryService.getComponents();
    const target = res.data.find((c) => c.available_quantity > 0);
    expect(target).toBeDefined();

    if (target) {
      await expect(
        inventoryService.adjustStock(
          {
            component_id: target.id,
            adjustment_type: 'stock_out',
            quantity: target.available_quantity + 9999,
            notes: 'Attempting invalid over-deduction',
          },
          'test-user-id'
        )
      ).rejects.toThrow(/Insufficient available stock/);
    }
  });

  it('adjusts stock in and updates transaction log', async () => {
    const res = await inventoryService.getComponents();
    const target = res.data[0]!;
    const previousQty = target.available_quantity;

    const updated = await inventoryService.adjustStock(
      {
        component_id: target.id,
        adjustment_type: 'stock_in',
        quantity: 5,
        notes: 'Test restock unit verification',
      },
      'test-user-id'
    );

    expect(updated.available_quantity).toBe(previousQty + 5);

    const txns = await inventoryService.getTransactions();
    expect(txns[0]?.transaction_type).toBe('stock_in');
    expect(txns[0]?.quantity).toBe(5);
  });
});

describe('Borrowing Service Operations', () => {
  it('fetches borrow requests', async () => {
    const res = await borrowingService.getRequests();
    expect(res.data.length).toBeGreaterThan(0);
    expect(res.data[0]?.request_number).toMatch(/^REQ-/);
  });

  it('updates request status atomically', async () => {
    const res = await borrowingService.getRequests({ status: 'pending' });
    const pendingReq = res.data[0];
    if (pendingReq) {
      const updated = await borrowingService.updateStatus(
        pendingReq.id,
        'approved',
        'approver-user-id',
        'Approval unit test'
      );
      expect(updated.status).toBe('approved');
      expect(updated.approved_by).toBe('approver-user-id');
    }
  });
});
