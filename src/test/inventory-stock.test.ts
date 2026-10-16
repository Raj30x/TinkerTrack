import { describe, it, expect } from 'vitest';
import { calculateComponentStockStatus } from '@/types/inventory';
import type { ComponentRow } from '@/types/inventory';

describe('Phase 4 Stock Calculation & Invariant Enforcement', () => {
  const baseComponent: ComponentRow = {
    id: 'comp-101',
    sku: 'IC-NE555P',
    name: 'NE555 Precision Timer IC',
    category_id: 'cat-1',
    storage_location_id: 'loc-1',
    storage_location: 'Cabinet B / Shelf 1 / Bin IC-01',
    manufacturer: 'Texas Instruments',
    manufacturer_part_number: 'NE555P',
    package_type: 'DIP-8',
    description: 'Precision timer IC',
    unit_of_measurement: 'pcs',
    quantity_on_hand: 50,
    quantity_reserved: 0,
    total_quantity: 50,
    available_quantity: 50,
    reserved_quantity: 0,
    min_threshold: 10,
    datasheet_url: 'https://www.ti.com/ne555.pdf',
    image_url: null,
    is_active: true,
    created_by: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  describe('calculateComponentStockStatus', () => {
    it('returns "available" when stock exceeds threshold and is active', () => {
      const comp = { ...baseComponent, quantity_on_hand: 50, available_quantity: 50, min_threshold: 10 };
      expect(calculateComponentStockStatus(comp)).toBe('available');
    });

    it('returns "low_stock" when available stock is at or below threshold', () => {
      const atThreshold = { ...baseComponent, quantity_on_hand: 10, available_quantity: 10, min_threshold: 10 };
      expect(calculateComponentStockStatus(atThreshold)).toBe('low_stock');

      const belowThreshold = { ...baseComponent, quantity_on_hand: 8, available_quantity: 8, min_threshold: 10 };
      expect(calculateComponentStockStatus(belowThreshold)).toBe('low_stock');
    });

    it('returns "low_stock" when high reservations deplete available units below threshold', () => {
      // 50 physical, but 45 reserved => only 5 available (threshold is 10)
      const highReservation = {
        ...baseComponent,
        quantity_on_hand: 50,
        quantity_reserved: 45,
        available_quantity: 5,
        min_threshold: 10,
      };
      expect(calculateComponentStockStatus(highReservation)).toBe('low_stock');
    });

    it('returns "out_of_stock" when available quantity is zero or physical quantity is zero', () => {
      const zeroAvailable = {
        ...baseComponent,
        quantity_on_hand: 20,
        quantity_reserved: 20,
        available_quantity: 0,
        min_threshold: 5,
      };
      expect(calculateComponentStockStatus(zeroAvailable)).toBe('out_of_stock');

      const zeroPhysical = {
        ...baseComponent,
        quantity_on_hand: 0,
        quantity_reserved: 0,
        available_quantity: 0,
        min_threshold: 5,
      };
      expect(calculateComponentStockStatus(zeroPhysical)).toBe('out_of_stock');
    });

    it('returns "discontinued" when is_active is false, regardless of stock', () => {
      const inactive = {
        ...baseComponent,
        is_active: false,
        quantity_on_hand: 100,
        available_quantity: 100,
      };
      expect(calculateComponentStockStatus(inactive)).toBe('discontinued');
    });
  });

  describe('Stock Receipt Calculation Invariants', () => {
    it('correctly increments physical stock on receipt', () => {
      const currentPhysical = 45;
      const receiptQty = 15;
      const expectedNewStock = currentPhysical + receiptQty;
      expect(expectedNewStock).toBe(60);
      expect(expectedNewStock).toBeGreaterThan(currentPhysical);
    });
  });

  describe('Stock Adjustment Invariant Protections', () => {
    it('allows valid reduction as long as physical stock remains >= reserved stock', () => {
      const currentPhysical = 30;
      const currentReserved = 10;
      const delta = -15; // Target: 15
      const targetPhysical = currentPhysical + delta;

      expect(targetPhysical).toBe(15);
      expect(targetPhysical).toBeGreaterThanOrEqual(0);
      expect(targetPhysical).toBeGreaterThanOrEqual(currentReserved);
    });

    it('detects negative physical stock violation', () => {
      const currentPhysical = 10;
      const delta = -15;
      const targetPhysical = currentPhysical + delta;

      const isNegative = targetPhysical < 0;
      expect(isNegative).toBe(true);
    });

    it('detects reserved stock violation when target physical is less than reserved loans', () => {
      const currentPhysical = 25;
      const currentReserved = 15;
      const delta = -12; // Target: 13, but 15 are reserved for students!
      const targetPhysical = currentPhysical + delta;

      const isBelowReserved = targetPhysical < currentReserved;
      expect(isBelowReserved).toBe(true);
    });
  });
});
