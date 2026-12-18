import { z } from 'zod';

/**
 * Rich text of the portfolio, as the Tiptap editor of the admin panel produces
 * it (JSON). Only known blocks, marks and attributes are accepted, and links to
 * web pages and emails only, so that it can be shown without being sanitized.
 */

export const RICH_TEXT_NODES = [
  'doc',
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'listItem',
  'blockquote',
  'codeBlock',
  'hardBreak',
  'horizontalRule',
  'text',
] as const;

export const RICH_TEXT_MARKS = ['bold', 'italic', 'strike', 'underline', 'code', 'link'] as const;

const safeLinkSchema = z.url({ protocol: /^(?:https?|mailto)$/u });

/** Whether a rich text may link to `href`. */
export function isSafeLink(href: string): boolean {
  return safeLinkSchema.safeParse(href).success;
}

const richTextMarkSchema = z
  .object({
    type: z.enum(RICH_TEXT_MARKS),
    attrs: z.object({ href: safeLinkSchema.optional() }).optional(),
  })
  .refine((mark) => mark.type !== 'link' || mark.attrs?.href !== undefined);

// Written out: inferred from its schema, a recursive type gets lost in the declaration files.
export type RichTextNode = {
  type: (typeof RICH_TEXT_NODES)[number];
  text?: string | undefined;
  attrs?: { level?: number | undefined; start?: number | undefined } | undefined;
  marks?: z.infer<typeof richTextMarkSchema>[] | undefined;
  content?: RichTextNode[] | undefined;
};
export type RichTextDocument = RichTextNode & { type: 'doc' };

const richTextNodeSchema = z.object({
  type: z.enum(RICH_TEXT_NODES),
  text: z.string().optional(),
  attrs: z
    .object({
      level: z.number().int().min(1).max(6).optional(),
      start: z.number().int().optional(),
    })
    .optional(),
  marks: z.array(richTextMarkSchema).optional(),
  get content(): z.ZodOptional<z.ZodArray<z.ZodType<RichTextNode, RichTextNode>>> {
    return z.array(richTextNodeSchema).optional();
  },
});

export const richTextSchema = richTextNodeSchema.extend({ type: z.literal('doc') });

/** The text of a rich text without its formatting, its blocks separated by spaces. */
export function richTextToPlainText(node: RichTextNode): string {
  const content = node.content ?? [];
  const inline = content.every((child) => child.type === 'text' || child.type === 'hardBreak');
  return `${node.text ?? ''}${content
    .map((child) => (child.type === 'hardBreak' ? ' ' : richTextToPlainText(child)))
    .join(inline ? '' : ' ')}`.trimEnd();
}

/** A rich text with some text in it. */
export const requiredRichTextSchema = richTextSchema.refine(
  (document) => richTextToPlainText(document).trim() !== '',
);

export const EMPTY_RICH_TEXT: RichTextDocument = { type: 'doc', content: [{ type: 'paragraph' }] };
