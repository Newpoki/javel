import type { RichTextDocument, RichTextNode } from '@javel/portfolio-utils';
import { render, screen } from '@testing-library/react';

import { RichText } from './rich-text.tsx';

const text = (value: string, marks?: RichTextNode['marks']): RichTextNode => ({
  type: 'text',
  text: value,
  ...(marks === undefined ? {} : { marks }),
});
const doc = (...content: RichTextNode[]): RichTextDocument => ({ type: 'doc', content });

describe('RichText', () => {
  it('shows blocks and lists', () => {
    render(
      <RichText
        document={doc(
          { type: 'heading', attrs: { level: 1 }, content: [text('Missions')] },
          {
            type: 'bulletList',
            content: [
              { type: 'listItem', content: [{ type: 'paragraph', content: [text('Looms')] }] },
              { type: 'listItem', content: [{ type: 'paragraph', content: [text('Cards')] }] },
            ],
          },
        )}
      />,
    );

    expect(screen.getByRole('heading', { level: 3, name: 'Missions' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Looms',
      'Cards',
    ]);
  });

  it('combines the marks of a text', () => {
    render(
      <RichText
        document={doc({
          type: 'paragraph',
          content: [
            text('engine', [
              { type: 'bold' },
              { type: 'link', attrs: { href: 'https://example.com/engine' } },
            ]),
          ],
        })}
      />,
    );

    const link = screen.getByRole('link', { name: 'engine' });
    expect(link).toHaveAttribute('href', 'https://example.com/engine');
    expect(link.querySelector('strong')).toHaveTextContent('engine');
  });

  it('shows HTML and unsafe links as plain text', () => {
    const { container } = render(
      <RichText
        document={doc({
          type: 'paragraph',
          content: [
            text('<script>alert(1)</script>'),
            text('click', [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }]),
          ],
        })}
      />,
    );

    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('a')).toBeNull();
    expect(container).toHaveTextContent('<script>alert(1)</script>click');
  });
});
