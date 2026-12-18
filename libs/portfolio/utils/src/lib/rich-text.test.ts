import { requiredRichTextSchema, richTextSchema, richTextToPlainText } from './rich-text.ts';

const linkTo = (href: string) => ({
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [{ type: 'text', text: 'here', marks: [{ type: 'link', attrs: { href } }] }],
    },
  ],
});

describe('richTextSchema', () => {
  it('accepts links to web pages and emails only', () => {
    expect(richTextSchema.safeParse(linkTo('https://example.com')).success).toBe(true);
    expect(richTextSchema.safeParse(linkTo('mailto:ada@example.com')).success).toBe(true);
    expect(richTextSchema.safeParse(linkTo('javascript:alert(1)')).success).toBe(false);
    expect(richTextSchema.safeParse(linkTo('/admin')).success).toBe(false);
  });

  it('rejects unknown blocks and drops unknown attributes', () => {
    expect(richTextSchema.safeParse({ type: 'doc', content: [{ type: 'iframe' }] }).success).toBe(
      false,
    );
    expect(
      richTextSchema.parse({
        type: 'doc',
        content: [{ type: 'paragraph', attrs: { onclick: 'alert(1)' } }],
      }),
    ).toEqual({ type: 'doc', content: [{ type: 'paragraph', attrs: {} }] });
  });

  it('tells an empty text apart', () => {
    const empty = { type: 'doc', content: [{ type: 'paragraph' }] };

    expect(richTextSchema.safeParse(empty).success).toBe(true);
    expect(requiredRichTextSchema.safeParse(empty).success).toBe(false);
  });
});

describe('richTextToPlainText', () => {
  it('separates the blocks, not the marks of a sentence', () => {
    expect(
      richTextToPlainText({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Front-' },
              { type: 'text', text: 'end', marks: [{ type: 'bold' }] },
            ],
          },
          { type: 'paragraph', content: [{ type: 'text', text: 'React' }] },
        ],
      }),
    ).toBe('Front-end React');
  });
});
