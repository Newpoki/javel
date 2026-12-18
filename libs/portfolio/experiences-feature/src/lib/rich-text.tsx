import { isSafeLink, type RichTextDocument, type RichTextNode } from '@javel/portfolio-utils';
import { cn } from 'cn';
import { createElement, Fragment, type ReactNode } from 'react';

export type RichTextProps = {
  document: RichTextDocument;
  className?: string;
};

/**
 * Shows a rich text with React elements, never HTML: whatever it holds cannot
 * run in the page.
 */
export function RichText({ document, className }: RichTextProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 leading-relaxed [&_li>p]:inline [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5',
        className,
      )}
    >
      {renderChildren(document)}
    </div>
  );
}

function renderChildren(node: RichTextNode): ReactNode {
  // Nodes have no identity but their place in the text.
  return node.content?.map((child, index) => <Fragment key={index}>{renderNode(child)}</Fragment>);
}

function renderNode(node: RichTextNode): ReactNode {
  const children = renderChildren(node);
  switch (node.type) {
    case 'doc':
      return children;
    case 'paragraph':
      return <p>{children}</p>;
    case 'heading':
      // The page and its experiences take the first two levels.
      return createElement(
        `h${Math.min((node.attrs?.level ?? 1) + 2, 6)}`,
        { className: 'font-semibold' },
        children,
      );
    case 'bulletList':
      return <ul>{children}</ul>;
    case 'orderedList':
      return <ol start={node.attrs?.start}>{children}</ol>;
    case 'listItem':
      return <li>{children}</li>;
    case 'blockquote':
      return <blockquote className="border-l-2 pl-4 italic">{children}</blockquote>;
    case 'codeBlock':
      return (
        <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-sm">
          <code>{children}</code>
        </pre>
      );
    case 'hardBreak':
      return <br />;
    case 'horizontalRule':
      return <hr />;
    case 'text':
    default:
      return renderText(node);
  }
}

type Mark = NonNullable<RichTextNode['marks']>[number];

/** The text of a node inside its marks (bold, link…). */
function renderText({ text, marks = [] }: RichTextNode): ReactNode {
  return marks.reduce<ReactNode>(applyMark, text);
}

function applyMark(children: ReactNode, { type, attrs }: Mark): ReactNode {
  switch (type) {
    case 'bold':
      return <strong>{children}</strong>;
    case 'italic':
      return <em>{children}</em>;
    case 'strike':
      return <s>{children}</s>;
    case 'underline':
      return <u>{children}</u>;
    case 'code':
      return <code className="rounded bg-muted px-1 py-0.5 text-sm">{children}</code>;
    case 'link':
    default:
      return attrs?.href !== undefined && isSafeLink(attrs.href) ? (
        <a
          href={attrs.href}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-4 hover:text-primary"
        >
          {children}
        </a>
      ) : (
        children
      );
  }
}
