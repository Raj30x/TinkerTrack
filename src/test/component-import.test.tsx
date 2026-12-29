import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ExcelJS from 'exceljs';
import { describe, expect, it, vi } from 'vitest';
import { ImportComponentsDialog } from '@/features/inventory/ImportComponentsDialog';
import { createComponentTemplate, readComponentWorkbook } from '@/features/inventory/componentWorkbook';

const { createComponent, recordStockReceipt } = vi.hoisted(() => ({
  createComponent: vi.fn(),
  recordStockReceipt: vi.fn(),
}));
vi.mock('@/services/inventory', () => ({ inventoryService: { createComponent, recordStockReceipt } }));

describe('Excel component import', () => {
  it('generates an Excel template that the importer can read', async () => {
    const rows = await readComponentWorkbook(await createComponentTemplate());
    expect(rows).toMatchObject([{ number: 2, values: { sku: 'EXAMPLE-RES-220', initial_quantity: 0 } }]);
  });

  it('previews workbook errors, creates valid components, and records starting stock', async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Components');
    sheet.addRows([
      ['sku', 'name', 'initial_quantity'],
      ['test-1', 'Resistor', 12],
      ['TEST-1', 'Duplicate resistor', 5],
      ['TEST-2', '', 3],
      ['USED-1', 'Existing component', 0],
    ]);
    const buffer = await workbook.xlsx.writeBuffer();
    const file = new File([buffer], 'components.xlsx');
    Object.defineProperty(file, 'arrayBuffer', { value: async () => buffer });
    createComponent.mockResolvedValueOnce({ id: 'component-1' })
      .mockRejectedValueOnce(new Error('A component with this SKU already exists.'));
    recordStockReceipt.mockResolvedValueOnce({});
    const onImported = vi.fn();

    render(<ImportComponentsDialog onImported={onImported} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Import Excel' }));
    fireEvent.change(screen.getByLabelText('Excel workbook'), { target: { files: [file] } });

    expect(await screen.findByText('Duplicate SKU in this workbook.')).toBeVisible();
    expect(screen.getByText(/Component name is required/)).toBeVisible();
    expect(createComponent).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Import 2 rows' }));

    expect(await screen.findByText('Imported')).toBeVisible();
    expect(await screen.findByText(/Failed: A component with this SKU already exists/)).toBeVisible();
    expect(createComponent).toHaveBeenCalledTimes(2);
    expect(createComponent).toHaveBeenCalledWith(expect.objectContaining({ sku: 'TEST-1', initial_quantity: 0 }));
    expect(recordStockReceipt).toHaveBeenCalledWith({
      componentId: 'component-1', quantity: 12, reference: 'Excel component import',
    });
    await waitFor(() => expect(onImported).toHaveBeenCalledOnce());
  });
});
