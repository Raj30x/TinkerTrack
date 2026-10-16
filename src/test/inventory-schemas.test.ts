import { describe, it, expect } from 'vitest';
import {
  componentSchema,
  stockReceiptSchema,
  stockAdjustmentSchema,
} from '@/schemas/inventory';

describe('Phase 4 Inventory Zod Validation Schemas', () => {
  describe('componentSchema', () => {
    it('accepts valid component input and normalizes SKU to uppercase', () => {
      const valid = {
        sku: 'res-10k-0805',
        name: '10k Ohm 0805 Resistor',
        category_id: '550e8400-e29b-41d4-a716-446655440000',
        min_threshold: 10,
        manufacturer: 'Yageo',
        manufacturer_part_number: 'RC0805FR-0710KL',
        package_type: '0805',
        unit_of_measurement: 'pcs',
        datasheet_url: 'https://www.yageo.com/datasheet.pdf',
        is_active: true,
      };

      const result = componentSchema.safeParse(valid);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.sku).toBe('RES-10K-0805');
        expect(result.data.min_threshold).toBe(10);
      }
    });

    it('rejects SKU that is too short or contains invalid special characters', () => {
      const invalidShort = {
        sku: 'R',
        name: 'Resistor',
      };
      const resShort = componentSchema.safeParse(invalidShort);
      expect(resShort.success).toBe(false);

      const invalidChars = {
        sku: 'RES#100$',
        name: 'Resistor',
      };
      const resChars = componentSchema.safeParse(invalidChars);
      expect(resChars.success).toBe(false);
    });

    it('validates datasheet URL format', () => {
      const invalidUrl = {
        sku: 'IC-555',
        name: 'NE555 Timer',
        datasheet_url: 'not-a-valid-url',
      };
      const res = componentSchema.safeParse(invalidUrl);
      expect(res.success).toBe(false);

      const emptyUrl = {
        sku: 'IC-555',
        name: 'NE555 Timer',
        datasheet_url: '',
      };
      const resEmpty = componentSchema.safeParse(emptyUrl);
      expect(resEmpty.success).toBe(true);
    });

    it('rejects negative minimum threshold', () => {
      const negativeThreshold = {
        sku: 'CAP-10UF',
        name: '10uF Capacitor',
        min_threshold: -5,
      };
      const res = componentSchema.safeParse(negativeThreshold);
      expect(res.success).toBe(false);
    });
  });

  describe('stockReceiptSchema', () => {
    const validCompId = '550e8400-e29b-41d4-a716-446655440000';

    it('accepts valid stock receipt with positive quantity', () => {
      const valid = {
        component_id: validCompId,
        quantity: 50,
        reference: 'Mouser PO-98124',
        notes: 'Batch Lot #A14',
      };
      const res = stockReceiptSchema.safeParse(valid);
      expect(res.success).toBe(true);
    });

    it('rejects zero or negative receipt quantity', () => {
      const zeroQty = {
        component_id: validCompId,
        quantity: 0,
      };
      const resZero = stockReceiptSchema.safeParse(zeroQty);
      expect(resZero.success).toBe(false);

      const negQty = {
        component_id: validCompId,
        quantity: -10,
      };
      const resNeg = stockReceiptSchema.safeParse(negQty);
      expect(resNeg.success).toBe(false);
    });

    it('rejects invalid UUID for component_id', () => {
      const invalidId = {
        component_id: 'not-a-uuid',
        quantity: 10,
      };
      const res = stockReceiptSchema.safeParse(invalidId);
      expect(res.success).toBe(false);
    });
  });

  describe('stockAdjustmentSchema', () => {
    const validCompId = '550e8400-e29b-41d4-a716-446655440000';

    it('accepts valid adjustment with positive or negative delta and justification reason', () => {
      const positiveAdj = {
        component_id: validCompId,
        adjustment_type: 'audit_adjustment',
        adjustment_quantity: 15,
        reason: 'Surplus discovered during semester end audit',
      };
      expect(stockAdjustmentSchema.safeParse(positiveAdj).success).toBe(true);

      const negativeAdj = {
        component_id: validCompId,
        adjustment_type: 'damaged_loss',
        adjustment_quantity: -4,
        reason: 'Broken pins discovered in storage bin',
      };
      expect(stockAdjustmentSchema.safeParse(negativeAdj).success).toBe(true);
    });

    it('rejects zero adjustment quantity delta', () => {
      const zeroAdj = {
        component_id: validCompId,
        adjustment_type: 'audit_adjustment',
        adjustment_quantity: 0,
        reason: 'Routine check',
      };
      const res = stockAdjustmentSchema.safeParse(zeroAdj);
      expect(res.success).toBe(false);
    });

    it('rejects adjustment without a justification reason', () => {
      const missingReason = {
        component_id: validCompId,
        adjustment_type: 'damaged_loss',
        adjustment_quantity: -2,
        reason: '',
      };
      const res = stockAdjustmentSchema.safeParse(missingReason);
      expect(res.success).toBe(false);
    });

    it('rejects invalid adjustment classification', () => {
      const invalidType = {
        component_id: validCompId,
        adjustment_type: 'invalid_classification',
        adjustment_quantity: 5,
        reason: 'Valid justification reason',
      };
      const res = stockAdjustmentSchema.safeParse(invalidType);
      expect(res.success).toBe(false);
    });
  });
});
