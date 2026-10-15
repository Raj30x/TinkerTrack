import { describe, it, expect } from 'vitest';
import { componentSchema, stockAdjustmentSchema } from '@/schemas/inventory';
import { borrowRequestSchema } from '@/schemas/borrowing';

describe('Inventory Zod Schemas', () => {
  it('validates a correct component form payload', () => {
    const validData = {
      sku: 'MCU-ESP32-S3',
      name: 'ESP32-S3 Development Board',
      description: 'Dual core Xtensa with AI vector acceleration',
      total_quantity: 20,
      min_threshold: 5,
      package_type: 'QFN-56 / Module',
      is_active: true,
    };

    const result = componentSchema.safeParse(validData);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.sku).toBe('MCU-ESP32-S3');
    }
  });

  it('rejects invalid SKU formats and negative quantities', () => {
    const invalidData = {
      sku: 'bad sku with spaces!',
      name: 'Test',
      total_quantity: -5,
      min_threshold: -1,
    };

    const result = componentSchema.safeParse(invalidData);
    expect(result.success).toBe(false);
  });

  it('validates stock adjustment schema', () => {
    const validAdjust = {
      component_id: '11111111-1111-1111-1111-111111111111',
      adjustment_type: 'stock_in',
      quantity: 10,
      notes: 'Received shipment from Mouser Electronics',
    };

    const result = stockAdjustmentSchema.safeParse(validAdjust);
    expect(result.success).toBe(true);
  });

  it('rejects stock adjustment with zero or negative quantity', () => {
    const invalidAdjust = {
      component_id: '11111111-1111-1111-1111-111111111111',
      adjustment_type: 'stock_in',
      quantity: 0,
      notes: 'Invalid count',
    };

    const result = stockAdjustmentSchema.safeParse(invalidAdjust);
    expect(result.success).toBe(false);
  });
});

describe('Borrowing Zod Schemas', () => {
  it('validates valid borrow request with future date', () => {
    const futureDate = new Date(Date.now() + 86400000 * 7).toISOString();
    const validRequest = {
      purpose: 'Senior design embedded sensor nodes verification',
      project_name: 'Solar Node',
      course_code: 'ECE-499',
      expected_return_date: futureDate,
      items: [
        {
          component_id: '11111111-1111-1111-1111-111111111111',
          quantity_requested: 2,
        },
      ],
    };

    const result = borrowRequestSchema.safeParse(validRequest);
    expect(result.success).toBe(true);
  });

  it('rejects borrow request with past return date or empty items', () => {
    const pastDate = new Date(Date.now() - 86400000).toISOString();
    const invalidRequest = {
      purpose: 'Testing past date',
      expected_return_date: pastDate,
      items: [],
    };

    const result = borrowRequestSchema.safeParse(invalidRequest);
    expect(result.success).toBe(false);
  });
});
