import { describe, it, expect } from 'vitest';
import { componentSchema, stockAdjustmentSchema } from '@/schemas/inventory';
import { borrowRequestSchema } from '@/schemas/borrowing';
import { registerSchema } from '@/schemas/auth';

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

  it('validates a component payload with Phase 2 normalized attributes', () => {
    const componentWithPhase2Attrs = {
      sku: 'RES-10K-025W',
      name: '10 kΩ 0.25W Metal Film Resistor',
      manufacturer: 'Yageo',
      manufacturer_part_number: 'MF0207FTE52-10K',
      package_type: 'Through-Hole Axial',
      unit_of_measurement: 'pcs',
      storage_location: 'Cabinet A / Shelf 1 / Bin R-01',
      total_quantity: 500,
      quantity_on_hand: 500,
      min_threshold: 50,
      datasheet_url: 'https://www.yageo.com/datasheet.pdf',
      is_active: true,
    };

    const result = componentSchema.safeParse(componentWithPhase2Attrs);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.manufacturer).toBe('Yageo');
      expect(result.data.unit_of_measurement).toBe('pcs');
    }
  });
});

describe('Authentication & User Registration Schemas', () => {
  it('validates valid user registration payload', () => {
    const validRegistration = {
      email: 'student.ece@university.edu',
      password: 'SecurePassword123',
      confirmPassword: 'SecurePassword123',
      full_name: 'Ananya Sharma',
      student_id: 'ECE-2026-084',
      department: 'Department of Electrical & Computer Engineering',
    };

    const result = registerSchema.safeParse(validRegistration);
    expect(result.success).toBe(true);
  });

  it('rejects registration when passwords do not match or format is weak', () => {
    const mismatchedPasswords = {
      email: 'student.ece@university.edu',
      password: 'SecurePassword123',
      confirmPassword: 'DifferentPassword456',
      full_name: 'Ananya Sharma',
    };

    const result = registerSchema.safeParse(mismatchedPasswords);
    expect(result.success).toBe(false);
  });
});
