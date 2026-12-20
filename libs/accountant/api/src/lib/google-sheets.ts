import {
  exportRows,
  toCents,
  toEuros,
  type ExportBody,
  type ExportMonth,
  type ExportRefusal,
  type ExportResult,
  type ExportRow,
} from '@javel/accountant-utils';
import { z } from 'zod';

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** Google refused the token: the user has to grant access again. */
export class GooglePermissionError extends Error {
  override name = 'GooglePermissionError';
}

/** Any other refusal of Google. */
class GoogleError extends Error {
  override name = 'GoogleError';
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';
const FILES = 'https://www.googleapis.com/drive/v3/files';
const TIMEOUT = 30_000;

/** What Google says of a missing scope, in Sheets and in Drive. */
const MISSING_SCOPE = /ACCESS_TOKEN_SCOPE_INSUFFICIENT|insufficientPermissions/u;

type Call = <T extends z.ZodType>(
  schema: T,
  method: 'GET' | 'POST' | 'PATCH',
  url: string,
  body?: object,
) => Promise<z.output<T>>;

function createCall(fetchGoogle: Fetch, token: string): Call {
  return async (schema, method, url, body) => {
    const response = await fetchGoogle(url, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT),
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    if (response.status === 401 || (response.status === 403 && MISSING_SCOPE.test(text))) {
      throw new GooglePermissionError();
    }
    if (!response.ok) {
      throw new GoogleError(response.status, `Google answered ${response.status}: ${text}`);
    }
    return schema.parse(JSON.parse(text));
  };
}

/**
 * The id of the sheet of a month, e.g. 202611: it tells which months a document has, even once
 * their sheets are renamed.
 */
const sheetIdOf = (month: string) => Number(month.replace('-', ''));

/** Widths of the columns, in pixels: the day, the label and the amount. */
const COLUMN_WIDTHS = [60, 320, 140];

const LOCALES = {
  fr: { locale: 'fr_FR', amount: '#,##0.00\\ "€"' },
  en: { locale: 'en_GB', amount: '"€"#,##0.00' },
} as const;

/** The cells of a row. Labels are written as texts: none is ever run as a formula. */
function toCells({ day, label, amount, isTotal }: ExportRow, locale: ExportBody['locale']) {
  const textFormat = { bold: isTotal };
  return {
    values: [
      day === null ? {} : { userEnteredValue: { numberValue: day } },
      label === null
        ? {}
        : { userEnteredValue: { stringValue: label }, userEnteredFormat: { textFormat } },
      amount === null
        ? {}
        : {
            userEnteredValue: { numberValue: toEuros(amount) },
            userEnteredFormat: {
              textFormat,
              numberFormat: { type: 'CURRENCY', pattern: LOCALES[locale].amount },
            },
          },
    ],
  };
}

const sheetSchema = z.object({
  properties: z.object({ sheetId: z.number(), title: z.string() }),
});
type SheetProperties = z.infer<typeof sheetSchema>['properties'];
const documentSchema = z.object({ spreadsheetId: z.string(), spreadsheetUrl: z.url() });
const existingDocumentSchema = documentSchema.extend({ sheets: z.array(sheetSchema) });
const ignoredSchema = z.unknown();

const DOCUMENT_FIELDS = 'fields=spreadsheetId,spreadsheetUrl';

/** A title that no other sheet has: those of Google Sheets are unique, whatever their case. */
function freeTitle(title: string, sheets: readonly SheetProperties[]): string {
  const taken = new Set(sheets.map((sheet) => sheet.title.toLowerCase()));
  let free = title;
  for (let index = 2; taken.has(free.toLowerCase()); index++) {
    free = `${title} (${index})`;
  }
  return free;
}

const isMonthSheet = ({ sheetId }: SheetProperties) =>
  sheetId >= 100_000 && sheetId <= 999_912 && sheetId % 100 >= 1 && sheetId % 100 <= 12;

/** Where to add the sheet of a month, for them to follow the calendar. */
function indexOf(sheetId: number, sheets: readonly SheetProperties[]): number {
  const before = sheets.findLastIndex((sheet) => isMonthSheet(sheet) && sheet.sheetId < sheetId);
  if (before !== -1) {
    return before + 1;
  }
  const after = sheets.findIndex((sheet) => isMonthSheet(sheet) && sheet.sheetId > sheetId);
  return after === -1 ? sheets.length : after;
}

/** The changes writing months into a document: new sheets, or the whole content of theirs. */
function toRequests({ months, labels, locale }: ExportBody, sheets: readonly SheetProperties[]) {
  const all = [...sheets];
  return months
    .toSorted((a, b) => sheetIdOf(a.month) - sheetIdOf(b.month))
    .flatMap((month) => {
      const sheetId = sheetIdOf(month.month);
      const rows = exportRows(month, labels);
      const gridProperties = { rowCount: rows.length, columnCount: COLUMN_WIDTHS.length };
      const requests: object[] = [];
      if (all.some((sheet) => sheet.sheetId === sheetId)) {
        requests.push(
          { unmergeCells: { range: { sheetId } } },
          {
            updateSheetProperties: {
              properties: { sheetId, gridProperties },
              fields: 'gridProperties',
            },
          },
          // Without any row, empties every cell, their format included.
          { updateCells: { range: { sheetId }, fields: '*' } },
        );
      } else {
        const title = freeTitle(month.title, all);
        const index = indexOf(sheetId, all);
        all.splice(index, 0, { sheetId, title });
        requests.push({ addSheet: { properties: { sheetId, title, index, gridProperties } } });
      }
      requests.push(
        {
          updateCells: {
            start: { sheetId, rowIndex: 0, columnIndex: 0 },
            rows: rows.map((row) => toCells(row, locale)),
            fields: 'userEnteredValue,userEnteredFormat',
          },
        },
        ...COLUMN_WIDTHS.map((pixelSize, column) => ({
          updateDimensionProperties: {
            range: { sheetId, dimension: 'COLUMNS', startIndex: column, endIndex: column + 1 },
            properties: { pixelSize },
            fields: 'pixelSize',
          },
        })),
      );
      return requests;
    });
}

/** Creates a document with its months at once: it never exists without them. */
function createDocument(call: Call, title: string, { months, labels, locale }: ExportBody) {
  return call(documentSchema, 'POST', `${SHEETS}?${DOCUMENT_FIELDS}`, {
    properties: { title, locale: LOCALES[locale].locale },
    sheets: months
      .toSorted((a, b) => sheetIdOf(a.month) - sheetIdOf(b.month))
      .map((month, index) => {
        const rows = exportRows(month, labels);
        return {
          properties: {
            sheetId: sheetIdOf(month.month),
            title: month.title,
            index,
            gridProperties: { rowCount: rows.length, columnCount: COLUMN_WIDTHS.length },
          },
          data: [
            {
              startRow: 0,
              startColumn: 0,
              rowData: rows.map((row) => toCells(row, locale)),
              columnMetadata: COLUMN_WIDTHS.map((pixelSize) => ({ pixelSize })),
            },
          ],
        };
      }),
  });
}

const fileSchema = z.object({
  trashed: z.boolean().default(false),
  contentRestrictions: z.array(z.object({ readOnly: z.boolean().default(false) })).default([]),
});

/** A document that can still be seen, and whether it is locked; null once deleted. */
async function findDocument(call: Call, spreadsheetId: string | null) {
  if (spreadsheetId === null) {
    return null;
  }
  const id = encodeURIComponent(spreadsheetId);
  try {
    const file = await call(
      fileSchema,
      'GET',
      `${FILES}/${id}?fields=trashed,contentRestrictions(readOnly)`,
    );
    if (file.trashed) {
      return null;
    }
    const document = await call(
      existingDocumentSchema,
      'GET',
      `${SHEETS}/${id}?${DOCUMENT_FIELDS},sheets.properties(sheetId,title)`,
    );
    return {
      ...document,
      sheets: document.sheets.map(({ properties }) => properties),
      isLocked: file.contentRestrictions.some(({ readOnly }) => readOnly),
    };
  } catch (error) {
    if (error instanceof GoogleError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

/** Protects a document against changes made by mistake, or lets Javel change it. */
async function setLocked(call: Call, spreadsheetId: string, locked: boolean): Promise<void> {
  await call(ignoredSchema, 'PATCH', `${FILES}/${encodeURIComponent(spreadsheetId)}?fields=id`, {
    contentRestrictions: [
      locked
        ? { readOnly: true, ownerRestricted: true, reason: 'Javel Accountant' }
        : { readOnly: false },
    ],
  });
}

const valuesSchema = z.object({
  valueRanges: z.array(
    z.object({
      values: z.array(z.array(z.union([z.string(), z.number(), z.boolean()]))).default([]),
    }),
  ),
});

/** The values of the sheets of months, in the same order, as Google holds them. */
async function readMonths(
  call: Call,
  spreadsheetId: string,
  months: readonly string[],
): Promise<(string | number | boolean)[][][]> {
  if (months.length === 0) {
    return [];
  }
  const { sheets } = await call(
    existingDocumentSchema,
    'GET',
    `${SHEETS}/${encodeURIComponent(spreadsheetId)}?${DOCUMENT_FIELDS},sheets.properties(sheetId,title)`,
  );
  const ranges = months.map((month) => {
    const sheet = sheets.find(({ properties }) => properties.sheetId === sheetIdOf(month));
    if (sheet === undefined) {
      throw new Error(`The document has no sheet for ${month}.`);
    }
    return `'${sheet.properties.title.replaceAll("'", "''")}'!A:C`;
  });
  const query = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE' });
  for (const range of ranges) {
    query.append('ranges', range);
  }
  const { valueRanges } = await call(
    valuesSchema,
    'GET',
    `${SHEETS}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${query.toString()}`,
  );
  return months.map((_month, index) => valueRanges[index]?.values ?? []);
}

/** Whether the values of a sheet are the rows sent. */
function holds(values: readonly (string | number | boolean)[][], rows: readonly ExportRow[]) {
  return (
    values.length === rows.length &&
    rows.every(({ day, label, amount }, index) => {
      const [dayCell = '', labelCell = '', amountCell = ''] = values[index] ?? [];
      return (
        dayCell === (day ?? '') &&
        labelCell === (label ?? '') &&
        (typeof amountCell === 'number' ? toCents(amountCell) === amount : amount === null)
      );
    })
  );
}

export type GoogleSheetsExport = {
  fetchGoogle: Fetch;
  token: string;
  /** The document of the account; null before its first export. */
  spreadsheetId: string | null;
  body: ExportBody;
  /** Remembers the document just created. */
  onCreated: (spreadsheetId: string) => Promise<void>;
  /** Told of what went wrong once everything was written. */
  onWarning: (error: unknown) => void;
};

/**
 * Writes months into the document of an account, created when it has none. Nothing is written
 * without the agreement of the user to replace the months that it already has; otherwise all
 * months are, or none.
 */
export async function exportToGoogleSheets({
  fetchGoogle,
  token,
  spreadsheetId,
  body,
  onCreated,
  onWarning,
}: GoogleSheetsExport): Promise<
  ExportResult | Exclude<ExportRefusal, { code: 'GOOGLE_PERMISSION_REQUIRED' }>
> {
  const call = createCall(fetchGoogle, token);
  /** Whether something done after writing worked; the export is a success anyway. */
  const attempt = async (action: () => Promise<boolean>): Promise<boolean> => {
    try {
      return await action();
    } catch (error) {
      onWarning(error);
      return false;
    }
  };
  const lock = (id: string) =>
    attempt(async () => {
      await setLocked(call, id, true);
      return true;
    });
  const finish = async (
    { spreadsheetId: id, spreadsheetUrl: url }: z.infer<typeof documentSchema>,
    locked: boolean,
    replaced: string[],
  ): Promise<ExportResult> => ({
    url,
    added: body.months.map(({ month }) => month).filter((month) => !replaced.includes(month)),
    replaced,
    verified: await attempt(async () => {
      const written = await readMonths(
        call,
        id,
        body.months.map(({ month }) => month),
      );
      return body.months.every((month: ExportMonth, index) =>
        holds(written[index] ?? [], exportRows(month, body.labels)),
      );
    }),
    locked,
  });

  const document = await findDocument(call, spreadsheetId);
  if (document === null) {
    if (body.newDocumentName === undefined) {
      return { code: 'DOCUMENT_MISSING' };
    }
    const created = await createDocument(call, body.newDocumentName, body);
    await onCreated(created.spreadsheetId);
    return finish(created, await lock(created.spreadsheetId), []);
  }

  const existing = body.months
    .map(({ month }) => month)
    .filter((month) => document.sheets.some(({ sheetId }) => sheetId === sheetIdOf(month)));
  if (existing.some((month) => !body.overwrite.includes(month))) {
    const values = await readMonths(call, document.spreadsheetId, existing);
    return {
      code: 'MONTHS_ALREADY_EXPORTED',
      months: existing.map((month, index) => ({
        month,
        // Only transactions have a day.
        count: (values[index] ?? []).filter(([day]) => typeof day === 'number').length,
      })),
    };
  }

  let locked = false;
  try {
    if (document.isLocked) {
      await setLocked(call, document.spreadsheetId, false);
    }
    await call(
      ignoredSchema,
      'POST',
      `${SHEETS}/${encodeURIComponent(document.spreadsheetId)}:batchUpdate`,
      { requests: toRequests(body, document.sheets) },
    );
  } finally {
    locked = await lock(document.spreadsheetId);
  }
  return finish(document, locked, existing);
}
