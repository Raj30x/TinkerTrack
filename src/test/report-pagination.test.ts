import { expect, it } from 'vitest';
import { readReportRows } from '@/services/reports';

it('exports every page even when the server returns fewer rows than requested', async () => {
  const records = Array.from({ length: 1037 }, (_, i) => i);
  const page = async (from: number, to: number) => ({
    data: records.slice(from, Math.min(from + 125, to + 1)), error: null,
  });
  expect(await readReportRows(page)).toEqual(records);
  expect(await readReportRows(page, 200)).toEqual(records.slice(0, 200));
});

it('fails the whole export when a later page is unavailable', async () => {
  const page = async (from: number) => from
    ? { data: null, error: new Error('Connection lost') }
    : { data: [1], error: null };
  await expect(readReportRows(page)).rejects.toThrow('Connection lost');
});
