import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Phase 4 Database Migration & Security Definer Invariants', () => {
  const migrationsDir = path.resolve(__dirname, '../../supabase/migrations');
  const phase4Migration = '20261016010000_phase4_inventory_management.sql';
  const migrationPath = path.join(migrationsDir, phase4Migration);
  const migrationContent = fs.readFileSync(migrationPath, 'utf-8');

  it('exists and contains valid SQL statements', () => {
    expect(fs.existsSync(migrationPath)).toBe(true);
    expect(migrationContent.length).toBeGreaterThan(1500);
  });

  describe('record_stock_receipt function security invariants', () => {
    it('is declared as SECURITY DEFINER with empty search_path', () => {
      expect(migrationContent).toMatch(/CREATE OR REPLACE FUNCTION public\.record_stock_receipt\(/i);
      expect(migrationContent).toMatch(
        /FUNCTION public\.record_stock_receipt\([\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = ''/i
      );
    });

    it('requires caller authentication and authoritative staff role', () => {
      expect(migrationContent).toMatch(/auth\.uid\(\)\s*IS\s*NULL/i);
      expect(migrationContent).toMatch(/public\.is_admin\(\)\s*OR\s*public\.is_lab_assistant\(\)/i);
      expect(migrationContent).toMatch(
        /RAISE EXCEPTION 'Unauthorized: Only laboratory administrators and assistants can record stock receipts\.'/i
      );
    });

    it('validates receipt quantity is strictly positive', () => {
      expect(migrationContent).toMatch(/p_quantity\s*IS\s*NULL\s*OR\s*p_quantity\s*<=\s*0/i);
      expect(migrationContent).toMatch(
        /RAISE EXCEPTION 'Validation Error: Stock receipt quantity must be a positive integer greater than zero\.'/i
      );
    });

    it('locks component row with FOR UPDATE to prevent concurrency race conditions', () => {
      expect(migrationContent).toMatch(
        /SELECT \* INTO v_comp\s+FROM public\.components\s+WHERE id = p_component_id\s+FOR UPDATE;/i
      );
    });

    it('atomically mutates quantity and inserts a stock_in transaction movement', () => {
      expect(migrationContent).toMatch(/UPDATE public\.components\s+SET quantity_on_hand = v_new_qty/i);
      expect(migrationContent).toMatch(/INSERT INTO public\.inventory_transactions/i);
      expect(migrationContent).toMatch(/'stock_in'::public\.transaction_type/i);
    });

    it('revokes execution from anon/public and grants to authenticated role', () => {
      expect(migrationContent).toMatch(
        /REVOKE EXECUTE ON FUNCTION public\.record_stock_receipt\(UUID, INTEGER, TEXT, TEXT\) FROM PUBLIC, anon;/i
      );
      expect(migrationContent).toMatch(
        /GRANT EXECUTE ON FUNCTION public\.record_stock_receipt\(UUID, INTEGER, TEXT, TEXT\) TO authenticated;/i
      );
    });
  });

  describe('adjust_stock function security invariants', () => {
    it('is declared as SECURITY DEFINER with empty search_path', () => {
      expect(migrationContent).toMatch(/CREATE OR REPLACE FUNCTION public\.adjust_stock\(/i);
      expect(migrationContent).toMatch(
        /FUNCTION public\.adjust_stock\([\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path = ''/i
      );
    });

    it('requires caller authentication and authoritative staff role', () => {
      expect(migrationContent).toMatch(/auth\.uid\(\)\s*IS\s*NULL/i);
      expect(migrationContent).toMatch(/public\.is_admin\(\)\s*OR\s*public\.is_lab_assistant\(\)/i);
      expect(migrationContent).toMatch(
        /RAISE EXCEPTION 'Unauthorized: Only laboratory administrators and assistants can adjust inventory stock\.'/i
      );
    });

    it('enforces non-zero delta and mandatory justification reason', () => {
      expect(migrationContent).toMatch(/p_adjustment_quantity\s*IS\s*NULL\s*OR\s*p_adjustment_quantity\s*=\s*0/i);
      expect(migrationContent).toMatch(
        /RAISE EXCEPTION 'Validation Error: A justified reason must be provided for laboratory inventory adjustment\.'/i
      );
    });

    it('enforces non-negative stock invariant and protects reserved loan stock', () => {
      expect(migrationContent).toMatch(/IF v_new_qty < 0 THEN/i);
      expect(migrationContent).toMatch(/Stock Adjustment Error: Adjustment would result in negative physical stock/i);
      expect(migrationContent).toMatch(/IF v_new_qty < v_comp\.quantity_reserved THEN/i);
      expect(migrationContent).toMatch(
        /Stock Adjustment Error: New physical stock \(%\) cannot be less than currently reserved loan stock/i
      );
    });

    it('locks component row with FOR UPDATE and records transactional movement', () => {
      expect(migrationContent).toMatch(/FOR UPDATE;/i);
      expect(migrationContent).toMatch(/UPDATE public\.components\s+SET quantity_on_hand = v_new_qty/i);
      expect(migrationContent).toMatch(/INSERT INTO public\.inventory_transactions/i);
    });

    it('revokes execution from anon/public and grants to authenticated role', () => {
      expect(migrationContent).toMatch(
        /REVOKE EXECUTE ON FUNCTION public\.adjust_stock\(UUID, INTEGER, TEXT, TEXT, TEXT\) FROM PUBLIC, anon;/i
      );
      expect(migrationContent).toMatch(
        /GRANT EXECUTE ON FUNCTION public\.adjust_stock\(UUID, INTEGER, TEXT, TEXT, TEXT\) TO authenticated;/i
      );
    });
  });

  describe('Performance and Search Indexes', () => {
    it('creates performance indexes for catalog name search, manufacturer, and category', () => {
      expect(migrationContent).toMatch(/CREATE INDEX IF NOT EXISTS idx_components_name_search/i);
      expect(migrationContent).toMatch(/CREATE INDEX IF NOT EXISTS idx_components_manufacturer_search/i);
      expect(migrationContent).toMatch(/CREATE INDEX IF NOT EXISTS idx_components_active_category/i);
    });
  });
});
