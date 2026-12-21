import {
  exportRows,
  exportTables,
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
  /** What Google said, as it says it. */
  readonly reason: string;

  constructor(status: number, reason: string) {
    super(`Google answered ${status}: ${reason}`);
    this.status = status;
    this.reason = reason;
  }
}

/** What an export was doing when it failed. */
export type ExportStep = 'read' | 'create' | 'unlock' | 'write';

/** Google failed, or answered what Javel did not expect, while an export was at `step`. */
export class ExportStepError extends Error {
  override name = 'ExportStepError';
  readonly step: ExportStep;
  /** What Google said, when it said something. */
  readonly reason: string | null;

  constructor(step: ExportStep, cause: unknown) {
    super(`The export failed at the ${step} step.`, { cause });
    this.step = step;
    this.reason = cause instanceof GoogleError ? cause.reason : null;
  }
}

/** Runs a step of an export, telling which one failed. */
async function during<T>(step: ExportStep, action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    throw error instanceof GooglePermissionError || error instanceof ExportStepError
      ? error
      : new ExportStepError(step, error);
  }
}

/** The message of a refusal of Google, or its whole answer when it has none. */
function reasonOf(text: string): string {
  const parsed = z
    .object({ error: z.object({ message: z.string().min(1) }) })
    .safeParse(safeJson(text));
  return (parsed.success ? parsed.data.error.message : text).slice(0, 500);
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * Waits between tries to write a document just unlocked: Google Sheets can go on refusing changes
 * for a little while once Google Drive has lifted the lock.
 */
export const WRITE_RETRY_DELAYS: readonly number[] = [500, 1000, 2000, 4000];

const wait = (milliseconds: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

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
      throw new GoogleError(response.status, reasonOf(text));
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

const BORDER = { style: 'SOLID', color: { red: 0.6, green: 0.6, blue: 0.6 } };
const TITLE_BACKGROUND = { red: 0.93, green: 0.93, blue: 0.93 };

/** A text or a number. Labels are written as texts: none is ever run as a formula. */
const valueOf = (value: string | number) =>
  typeof value === 'number' ? { numberValue: value } : { stringValue: value };

/**
 * The cells of a row of a table, its first and last rows closing its border. Totals are in bold,
 * titles on a grey background.
 */
function toCells(
  { day, label, amount, style }: ExportRow,
  { isFirst, isLast }: { isFirst: boolean; isLast: boolean },
  locale: ExportBody['locale'],
) {
  const values = [day, label, amount === null ? null : toEuros(amount)];
  return {
    values: values.map((value, column) => ({
      ...(value === null ? {} : { userEnteredValue: valueOf(value) }),
      userEnteredFormat: {
        textFormat: { bold: style !== 'line' },
        ...(style === 'title' ? { backgroundColor: TITLE_BACKGROUND } : {}),
        ...(column === 2 && amount !== null
          ? { numberFormat: { type: 'CURRENCY', pattern: LOCALES[locale].amount } }
          : {}),
        borders: {
          ...(isFirst ? { top: BORDER } : {}),
          ...(isLast ? { bottom: BORDER } : {}),
          ...(column === 0 ? { left: BORDER } : {}),
          ...(column === values.length - 1 ? { right: BORDER } : {}),
        },
      },
    })),
  };
}

/** The rows of the sheet of a month: its tables, each in a border, an empty row between them. */
function toSheetRows(month: ExportMonth, body: ExportBody) {
  return exportTables(month, body).flatMap((rows, index) => [
    ...(index === 0 ? [] : [{ values: [] }]),
    ...rows.map((row, position) =>
      toCells(row, { isFirst: position === 0, isLast: position === rows.length - 1 }, body.locale),
    ),
  ]);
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

/** Where to add the sheet of a month: before those of earlier months, the latest at the left. */
function indexOf(sheetId: number, sheets: readonly SheetProperties[]): number {
  const earlier = sheets.findIndex((sheet) => isMonthSheet(sheet) && sheet.sheetId < sheetId);
  if (earlier !== -1) {
    return earlier;
  }
  const later = sheets.findLastIndex((sheet) => isMonthSheet(sheet) && sheet.sheetId > sheetId);
  return later === -1 ? sheets.length : later + 1;
}

/** The latest month first, as their sheets go from left to right. */
const latestFirst = (a: ExportMonth, b: ExportMonth) => sheetIdOf(b.month) - sheetIdOf(a.month);

/** The changes writing months into a document: new sheets, or the whole content of theirs. */
function toRequests(body: ExportBody, sheets: readonly SheetProperties[]) {
  const all = [...sheets];
  return body.months.toSorted(latestFirst).flatMap((month) => {
    const sheetId = sheetIdOf(month.month);
    const rows = toSheetRows(month, body);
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
          rows,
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
function createDocument(call: Call, title: string, body: ExportBody) {
  const { months, locale } = body;
  return call(documentSchema, 'POST', `${SHEETS}?${DOCUMENT_FIELDS}`, {
    properties: { title, locale: LOCALES[locale].locale },
    sheets: months.toSorted(latestFirst).map((month, index) => {
      const rows = toSheetRows(month, body);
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
            rowData: rows,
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
function holds(
  values: readonly (string | number | boolean)[][],
  rows: readonly (ExportRow | null)[],
) {
  return (
    values.length === rows.length &&
    rows.every((row, index) => {
      const [dayCell = '', labelCell = '', amountCell = ''] = values[index] ?? [];
      if (row === null) {
        return dayCell === '' && labelCell === '' && amountCell === '';
      }
      const { day, label, amount } = row;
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
  /** Waits before each new try to write a document that Google still holds as locked. */
  retryDelays?: readonly number[];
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
  retryDelays = WRITE_RETRY_DELAYS,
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
        holds(written[index] ?? [], exportRows(month, body)),
      );
    }),
    locked,
  });

  const document = await during('read', () => findDocument(call, spreadsheetId));
  if (document === null) {
    if (body.newDocumentName === undefined) {
      return { code: 'DOCUMENT_MISSING' };
    }
    const { newDocumentName } = body;
    const created = await during('create', () => createDocument(call, newDocumentName, body));
    await onCreated(created.spreadsheetId);
    return finish(created, await lock(created.spreadsheetId), []);
  }

  const existing = body.months
    .map(({ month }) => month)
    .filter((month) => document.sheets.some(({ sheetId }) => sheetId === sheetIdOf(month)));
  if (existing.some((month) => !body.overwrite.includes(month))) {
    const values = await during('read', () => readMonths(call, document.spreadsheetId, existing));
    return {
      code: 'MONTHS_ALREADY_EXPORTED',
      months: existing.map((month, index) => ({
        month,
        // Only transactions have a day.
        count: (values[index] ?? []).filter(([day]) => typeof day === 'number').length,
      })),
    };
  }

  const write = () =>
    call(
      ignoredSchema,
      'POST',
      `${SHEETS}/${encodeURIComponent(document.spreadsheetId)}:batchUpdate`,
      {
        requests: toRequests(body, document.sheets),
      },
    );
  /** Writes, and tries again while Google still holds the document as locked. */
  const writeUnlocked = async (delays: readonly number[]): Promise<unknown> => {
    const [delay, ...later] = delays;
    if (delay === undefined) {
      return write();
    }
    try {
      return await write();
    } catch (error) {
      // A batch of changes is applied in full or not at all: trying again is safe.
      if (!(error instanceof GoogleError && error.status === 403)) {
        throw error;
      }
      onWarning(error);
      await wait(delay);
      return writeUnlocked(later);
    }
  };
  let locked = false;
  try {
    // Even when Google Drive said it was not: a lock can come back from another export.
    await during('unlock', () => setLocked(call, document.spreadsheetId, false));
    await during('write', () => writeUnlocked(retryDelays));
  } finally {
    locked = await lock(document.spreadsheetId);
  }
  return finish(document, locked, existing);
}
