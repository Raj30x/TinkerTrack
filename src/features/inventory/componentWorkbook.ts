import { componentSchema, type ComponentFormValues } from '@/schemas/inventory';

const columns = [
  'sku', 'name', 'description', 'manufacturer', 'manufacturer_part_number',
  'package_type', 'storage_location', 'unit_of_measurement', 'min_threshold', 'initial_quantity',
] as const;

export type ImportRow = {
  number: number;
  sku: string;
  values?: ComponentFormValues;
  error?: string;
};

export async function createComponentTemplate() {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Components');
  sheet.columns = columns.map((header) => ({ header, width: Math.max(18, header.length + 2) }));
  sheet.getRow(1).font = { bold: true };
  sheet.getColumn(1).numFmt = '@';
  sheet.addRow(['EXAMPLE-RES-220', '220 ohm resistor', 'Replace this example row', '', '', 'Through hole', '', 'pcs', 5, 0]);
  return workbook.xlsx.writeBuffer();
}

export async function readComponentWorkbook(buffer: ArrayBuffer): Promise<ImportRow[]> {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount > 501 || sheet.columnCount > 30) {
    throw new Error('Use the template with up to 500 component rows.');
  }

  const headers = new Map<string, number>();
  sheet.getRow(1).eachCell((cell, index) => {
    const header = cell.text.trim().toLowerCase();
    if (headers.has(header)) throw new Error('The workbook contains duplicate column headers.');
    headers.set(header, index);
  });
  if (!headers.has('sku') || !headers.has('name')) {
    throw new Error('The first sheet must have sku and name headers in row 1. Use the template to get started.');
  }

  const rows: ImportRow[] = [];
  const seen = new Set<string>();
  for (let number = 2; number <= sheet.rowCount; number++) {
    const row = sheet.getRow(number);
    if (!row.hasValues) continue;
    const values: Record<string, string> = {};
    for (const column of columns) {
      const index = headers.get(column);
      const cell = index ? row.getCell(index) : undefined;
      if (cell && (typeof cell.value === 'string' || typeof cell.value === 'number')) {
        const value = cell.text.trim();
        if (value) values[column] = value;
      } else if (cell?.value != null) {
        rows.push({ number, sku: values.sku ?? '', error: 'Use plain text or numbers in ' + column + '.' });
        break;
      }
    }
    if (rows.at(-1)?.number === number) continue;
    const sku = values.sku?.toUpperCase() ?? '';
    const parsed = componentSchema.safeParse({ sku: '', name: '', ...values });
    if (!parsed.success) {
      rows.push({ number, sku, error: parsed.error.issues.map((issue) => issue.message).join('; ') });
    } else if (seen.has(sku)) {
      rows.push({ number, sku, error: 'Duplicate SKU in this workbook.' });
    } else {
      seen.add(sku);
      rows.push({ number, sku, values: parsed.data });
    }
  }
  if (!rows.length) throw new Error('The first sheet has no component rows.');
  return rows;
}
