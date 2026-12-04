import { describe, expect, it, vi } from 'vitest';
import { safeWebUrl } from '@/utils/urls';
import { componentSchema } from '@/schemas/inventory';
import { inventoryService } from '@/services/inventory';
import { supabase } from '@/lib/supabase';

vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: { rpc: vi.fn(), from: vi.fn() },
}));

describe('catalog URL safety', () => {
  it.each(['javascript:alert(1)', 'data:text/html,test', 'file:///etc/passwd', '//untrusted.test/path'])('rejects %s', value => {
    expect(safeWebUrl(value)).toBeUndefined();
    expect(componentSchema.safeParse({ sku: 'SEC-1', name: 'Test part', datasheet_url: value }).success).toBe(false);
  });
  it('accepts HTTP and HTTPS datasheets', () => {
    expect(safeWebUrl('https://example.test/part.pdf')).toBe('https://example.test/part.pdf');
    expect(safeWebUrl('http://example.test/part.pdf')).toBe('http://example.test/part.pdf');
  });
});

it('fails a missing stock RPC without attempting direct stock writes', async () => {
  vi.mocked(supabase.rpc).mockResolvedValueOnce({ data: null, error: { message: 'function record_stock_receipt does not exist' } } as Awaited<ReturnType<typeof supabase.rpc>>);
  await expect(inventoryService.recordStockReceipt({ componentId: 'part', quantity: 2 })).rejects.toMatchObject({ message: 'function record_stock_receipt does not exist' });
  expect(supabase.from).not.toHaveBeenCalled();
});
