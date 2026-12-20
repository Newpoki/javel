import { z } from 'zod';

import type { Fetch } from './google-sheets.ts';

type Cell = { value?: string | number; bold?: boolean; borders?: string };
type Sheet = { sheetId: number; title: string; rows: Cell[][] };
type Document = {
  id: string;
  title: string;
  sheets: Sheet[];
  trashed: boolean;
  locked: boolean;
  /** Writes that Google Sheets still refuses, as if the document were locked. */
  lingeringLock: number;
};

/** Calls to make fail, by what they do. */
export type FakeGoogleFailure =
  | 'create'
  | 'write'
  | 'read'
  | 'lock'
  | 'unlock'
  /** Writes reply that they worked, but lose the last row of what they write. */
  | 'partial';

const cellSchema = z.object({
  userEnteredValue: z
    .object({ stringValue: z.string().optional(), numberValue: z.number().optional() })
    .optional(),
  userEnteredFormat: z
    .object({
      textFormat: z.object({ bold: z.boolean().optional() }).optional(),
      borders: z
        .object({
          top: z.unknown().optional(),
          bottom: z.unknown().optional(),
          left: z.unknown().optional(),
          right: z.unknown().optional(),
        })
        .optional(),
    })
    .optional(),
});
const rowsSchema = z.array(z.object({ values: z.array(cellSchema) }));
const sheetRefSchema = z.object({ sheetId: z.number() });
const requestSchema = z.union([
  z.object({
    addSheet: z.object({
      properties: sheetRefSchema.extend({ title: z.string(), index: z.number() }),
    }),
  }),
  z.object({
    updateCells: z.object({
      range: sheetRefSchema.optional(),
      start: sheetRefSchema.optional(),
      rows: rowsSchema.optional(),
    }),
  }),
  z.object({ unmergeCells: z.object({ range: sheetRefSchema }) }),
  z.object({ updateSheetProperties: z.object({ properties: sheetRefSchema }) }),
  z.object({ updateDimensionProperties: z.object({ range: sheetRefSchema }) }),
]);
const createSchema = z.object({
  properties: z.object({ title: z.string() }),
  sheets: z.array(
    z.object({
      properties: sheetRefSchema.extend({ title: z.string() }),
      data: z.array(z.object({ rowData: rowsSchema })),
    }),
  ),
});
const restrictionSchema = z.object({
  contentRestrictions: z.tuple([z.object({ readOnly: z.boolean() })]),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const failure = (status: number, reason: string) =>
  json({ error: { code: status, message: reason, errors: [{ reason }] } }, status);

const rowsOf = (rows: z.infer<typeof rowsSchema>): Cell[][] =>
  rows.map(({ values }) =>
    values.map(({ userEnteredValue: value, userEnteredFormat: format }) => {
      const content = value?.stringValue ?? value?.numberValue;
      return {
        ...(content === undefined ? {} : { value: content }),
        ...(format?.textFormat?.bold === true ? { bold: true } : {}),
        ...(format?.borders === undefined
          ? {}
          : {
              borders: Object.keys(format.borders)
                .map((side) => side[0])
                .join(''),
            }),
      };
    }),
  );

const documentUrl = (id: string) => `https://docs.google.com/spreadsheets/d/${id}/edit`;

const presentDocument = ({ id, sheets }: Document) => ({
  spreadsheetId: id,
  spreadsheetUrl: documentUrl(id),
  sheets: sheets.map(({ sheetId, title }) => ({ properties: { sheetId, title } })),
});

const isTitleTaken = (sheets: readonly Sheet[], title: string) =>
  sheets.some((sheet) => sheet.title.toLowerCase() === title.toLowerCase());

/** The values of a sheet as Google reads them: without the empty cells ending a row. */
const valuesOf = (sheet: Sheet | undefined) =>
  (sheet?.rows ?? []).map((row) => {
    const cells = row.map((cell) => cell.value ?? '');
    while (cells.at(-1) === '') {
      cells.pop();
    }
    return cells;
  });

/**
 * Google Drive and Sheets, as far as exports use them, kept in memory. It is strict where Google is:
 * a locked document cannot be written, titles are unique and every batch of changes is atomic.
 */
export function createFakeGoogle({ token = 'token' }: { token?: string } = {}) {
  const documents = new Map<string, Document>();
  const failures = new Set<FakeGoogleFailure>();
  const calls: string[] = [];
  let sequence = 0;
  let scopeRevoked = false;
  /** How many writes Google Sheets refuses once Google Drive unlocks a document. */
  let lockLingers = 0;

  /** Applies a batch of changes to a copy: the document only changes when all of them work. */
  function update(document: Document, body: unknown): Response {
    const requests = z.object({ requests: z.array(requestSchema) }).safeParse(body);
    if (!requests.success) {
      return failure(400, 'badRequest');
    }
    const sheets = structuredClone(document.sheets);
    const sheetOf = (ref: { sheetId: number } | undefined) =>
      sheets.find(({ sheetId }) => sheetId === ref?.sheetId);
    for (const request of requests.data.requests) {
      if ('addSheet' in request) {
        const { properties } = request.addSheet;
        if (sheetOf(properties) !== undefined || isTitleTaken(sheets, properties.title)) {
          return failure(400, 'badRequest');
        }
        sheets.splice(properties.index, 0, { ...properties, rows: [] });
      } else if ('updateCells' in request) {
        const { range, start, rows } = request.updateCells;
        const sheet = sheetOf(range ?? start);
        if (sheet === undefined) {
          return failure(400, 'badRequest');
        }
        sheet.rows = rows === undefined ? [] : rowsOf(rows);
        if (failures.has('partial')) {
          sheet.rows.pop();
        }
      } else {
        const ref =
          'unmergeCells' in request
            ? request.unmergeCells.range
            : 'updateSheetProperties' in request
              ? request.updateSheetProperties.properties
              : request.updateDimensionProperties.range;
        if (sheetOf(ref) === undefined) {
          return failure(400, 'badRequest');
        }
      }
    }
    document.sheets = sheets;
    return json({ replies: [] });
  }

  function create(body: unknown): Response {
    if (failures.has('create')) {
      return failure(500, 'backendError');
    }
    const { properties, sheets } = createSchema.parse(body);
    const created: Document = {
      id: `spreadsheet-${++sequence}`,
      title: properties.title,
      trashed: false,
      locked: false,
      lingeringLock: 0,
      sheets: sheets.map(({ properties: sheet, data }) => ({
        ...sheet,
        rows: rowsOf(data[0]?.rowData ?? []),
      })),
    };
    documents.set(created.id, created);
    return json(presentDocument(created));
  }

  const fetchGoogle: Fetch = async (address, init) => {
    const url = new URL(address);
    const method = init.method ?? 'GET';
    calls.push(`${method} ${url.pathname}`);
    if (new Headers(init.headers).get('authorization') !== `Bearer ${token}`) {
      return failure(401, 'authError');
    }
    if (scopeRevoked) {
      return failure(403, 'insufficientPermissions');
    }
    const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    if (url.pathname === '/v4/spreadsheets' && method === 'POST') {
      return create(body);
    }
    const [, id = '', suffix = ''] =
      /^\/(?:drive\/v3\/files|v4\/spreadsheets)\/([^/:]+)(.*)$/u.exec(url.pathname) ?? [];
    const document = documents.get(decodeURIComponent(id));
    if (document === undefined) {
      return failure(404, 'notFound');
    }

    if (url.pathname.startsWith('/drive/')) {
      if (method === 'PATCH') {
        const [{ readOnly }] = restrictionSchema.parse(body).contentRestrictions;
        if (failures.has(readOnly ? 'lock' : 'unlock')) {
          return failure(500, 'backendError');
        }
        if (document.locked && !readOnly) {
          document.lingeringLock = lockLingers;
        }
        document.locked = readOnly;
        return json({ id: document.id });
      }
      return json({
        trashed: document.trashed,
        contentRestrictions: [{ readOnly: document.locked }],
      });
    }
    if (suffix === ':batchUpdate') {
      if (failures.has('write')) {
        return failure(500, 'backendError');
      }
      if (document.lingeringLock > 0) {
        document.lingeringLock--;
        return failure(403, 'The caller does not have permission');
      }
      return document.locked ? failure(403, 'forbidden') : update(document, body);
    }
    if (suffix === '/values:batchGet') {
      if (failures.has('read')) {
        return failure(500, 'backendError');
      }
      return json({
        valueRanges: url.searchParams.getAll('ranges').map((range) => {
          const title = /^'(.*)'!A:C$/u.exec(range)?.[1]?.replaceAll("''", "'");
          const values = valuesOf(document.sheets.find((sheet) => sheet.title === title));
          return values.length === 0 ? { range } : { range, values };
        }),
      });
    }
    return json(presentDocument(document));
  };

  return {
    fetchGoogle,
    calls,
    failures,
    documents,
    /** Makes Google Sheets refuse that many writes once a document is unlocked, as it can. */
    lingerLock: (writes: number) => {
      lockLingers = writes;
    },
    revokeScope: () => {
      scopeRevoked = true;
    },
    /** What the user may do in Google Drive. */
    unlock: (id: string) => {
      const document = documents.get(id);
      if (document !== undefined) {
        document.locked = false;
      }
    },
    trash: (id: string) => {
      const document = documents.get(id);
      if (document !== undefined) {
        document.trashed = true;
      }
    },
    /**
     * The borders of the cells of a sheet, by row: `t`, `b`, `l` and `r` for their top, bottom,
     * left and right sides.
     */
    bordersOf: (id: string, title: string) =>
      (documents.get(id)?.sheets.find((sheet) => sheet.title === title)?.rows ?? []).map((row) =>
        row.map(({ borders = '' }) => borders),
      ),
    /** The values of every sheet, by title; those of totals in bold, as `**135.56**`. */
    contentOf: (id: string) =>
      Object.fromEntries(
        (documents.get(id)?.sheets ?? []).map(({ title, rows }) => [
          title,
          rows.map((row) =>
            row.map(({ value, bold }) =>
              value === undefined ? null : bold === true ? `**${String(value)}**` : value,
            ),
          ),
        ]),
      ),
  };
}
