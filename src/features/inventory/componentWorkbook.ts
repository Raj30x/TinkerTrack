import { componentSchema, type ComponentFormValues } from '@/schemas/inventory';

const columns = [
  'sku', 'name', 'description', 'manufacturer', 'manufacturer_part_number',
  'package_type', 'storage_location', 'unit_of_measurement', 'min_threshold', 'initial_quantity',
] as const;
const example = ['EXAMPLE-RES-220', '220 ohm resistor', 'Replace this example row', '', '', 'Through hole', '', 'pcs', 5, 0];

export type ImportRow = {
  number: number;
  sku: string;
  values?: ComponentFormValues;
  error?: string;
};

export function createComponentCsvTemplate() {
  return [columns.join(','), example.join(',')].join('\r\n') + '\r\n';
}

export async function createComponentTemplate() {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Components');
  sheet.columns = columns.map((header) => ({ header, width: Math.max(18, header.length + 2) }));
  sheet.getRow(1).font = { bold: true };
  sheet.getColumn(1).numFmt = '@';
  sheet.addRow(example);
  return workbook.xlsx.writeBuffer();
}

function validateRows(records: unknown[][], source: 'workbook' | 'CSV file'): ImportRow[] {
  if (records.length > 501 || records.some((record) => record.length > 30)) {
    throw new Error('Use the template with up to 500 component rows and 30 columns.');
  }
  const headers = new Map<string, number>();
  records[0]?.forEach((value, index) => {
    const header = String(value ?? '').trim().toLowerCase();
    if (!header) return;
    if (headers.has(header)) throw new Error('The ' + source + ' contains duplicate column headers.');
    headers.set(header, index);
  });
  if (!headers.has('sku') || !headers.has('name')) {
    throw new Error('Add sku and name headers in row 1, or use the template.');
  }

  const rows: ImportRow[] = [];
  const seen = new Set<string>();
  records.slice(1).forEach((record, index) => {
    if (!record.some((value) => value != null && value !== '')) return;
    const number = index + 2;
    const values: Record<string, string> = {};
    for (const column of columns) {
      const cellIndex = headers.get(column);
      const value = cellIndex === undefined ? undefined : record[cellIndex];
      if (value == null) continue;
      if (typeof value !== 'string' && typeof value !== 'number') {
        rows.push({ number, sku: values.sku ?? '', error: 'Use plain text or numbers in ' + column + '.' });
        return;
      }
      const trimmed = String(value).trim();
      if (trimmed) values[column] = trimmed;
    }
    const sku = values.sku?.toUpperCase() ?? '';
    const parsed = componentSchema.safeParse({ sku: '', name: '', ...values });
    if (!parsed.success) {
      rows.push({ number, sku, error: parsed.error.issues.map((issue) => issue.message).join('; ') });
    } else if (seen.has(sku)) {
      rows.push({ number, sku, error: 'Duplicate SKU in this ' + source + '.' });
    } else {
      seen.add(sku);
      rows.push({ number, sku, values: parsed.data });
    }
  });
  if (!rows.length) throw new Error('The ' + source + ' has no component rows.');
  return rows;
}

export async function readComponentCsv(content: string): Promise<ImportRow[]> {
  const { default: Papa } = await import('papaparse');
  const { data, errors } = Papa.parse<string[]>(content, { delimiter: ',' });
  const parseError = errors[0];
  if (parseError) throw new Error('Invalid CSV: ' + parseError.message);
  while (data.at(-1)?.every((value) => !value.trim())) data.pop();
  return validateRows(data, 'CSV file');
}

export async function readComponentWorkbook(buffer: ArrayBuffer): Promise<ImportRow[]> {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount > 501 || sheet.columnCount > 30) {
    throw new Error('Use the template with up to 500 component rows and 30 columns.');
  }
  const records = Array.from({ length: sheet.rowCount }, (_, index) => {
    const values: unknown[] = [];
    sheet.getRow(index + 1).eachCell((cell, number) => {
      values[number - 1] = index === 0 ? cell.text : cell.value;
    });
    return values;
  });
  return validateRows(records, 'workbook');
}
