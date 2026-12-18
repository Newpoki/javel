import {
  isSafeLink,
  richTextSchema,
  EMPTY_RICH_TEXT,
  type RichTextDocument,
} from '@javel/portfolio-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Input } from '@javel/shared-ui/components/input';
import { Popover, PopoverContent, PopoverTrigger } from '@javel/shared-ui/components/popover';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';
import {
  BoldIcon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  ListOrderedIcon,
  StrikethroughIcon,
} from 'lucide-react';
import { useId, useState } from 'react';

const EXTENSIONS = [
  StarterKit.configure({
    link: { openOnClick: false, isAllowedUri: isSafeLink },
  }),
];

/** The buttons of the toolbar: what each one switches on and off. */
const FORMATS = [
  { name: 'bold', Icon: BoldIcon, toggle: (editor: Editor) => editor.chain().focus().toggleBold() },
  {
    name: 'italic',
    Icon: ItalicIcon,
    toggle: (editor: Editor) => editor.chain().focus().toggleItalic(),
  },
  {
    name: 'strike',
    Icon: StrikethroughIcon,
    toggle: (editor: Editor) => editor.chain().focus().toggleStrike(),
  },
  {
    name: 'bulletList',
    Icon: ListIcon,
    toggle: (editor: Editor) => editor.chain().focus().toggleBulletList(),
  },
  {
    name: 'orderedList',
    Icon: ListOrderedIcon,
    toggle: (editor: Editor) => editor.chain().focus().toggleOrderedList(),
  },
] as const;

export type RichTextEditorProps = {
  id: string;
  /** Names the text being edited. */
  label: string;
  /** Text the editor starts with; it then keeps its own. */
  initialValue: RichTextDocument;
  onChange: (value: RichTextDocument) => void;
  onBlur: () => void;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
};

/** A text editor with formatting, lists and links. */
export function RichTextEditor({
  id,
  label,
  initialValue,
  onChange,
  onBlur,
  'aria-invalid': isInvalid,
  'aria-describedby': describedBy,
}: RichTextEditorProps) {
  const { t } = useTranslation('portfolioAdmin');
  const editor = useEditor({
    extensions: EXTENSIONS,
    content: initialValue,
    editorProps: {
      attributes: {
        id,
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
        'aria-invalid': String(isInvalid),
        ...(describedBy === undefined ? {} : { 'aria-describedby': describedBy }),
        class:
          'flex min-h-32 flex-col gap-3 px-2.5 py-2 text-sm leading-relaxed outline-none [&_a]:underline [&_li>p]:inline [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5',
      },
    },
    onUpdate: ({ editor: updated }) => {
      // Keeps what the API accepts. A text it would refuse counts as missing, so that
      // it cannot be saved as it was before the change.
      onChange(richTextSchema.safeParse(updated.getJSON()).data ?? EMPTY_RICH_TEXT);
    },
    onBlur,
  });
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive('bold'),
      italic: current.isActive('italic'),
      strike: current.isActive('strike'),
      bulletList: current.isActive('bulletList'),
      orderedList: current.isActive('orderedList'),
    }),
  });

  return (
    <div
      data-invalid={isInvalid}
      className="rounded-lg border border-input transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 data-[invalid=true]:border-destructive dark:bg-input/30"
    >
      <div
        role="toolbar"
        aria-label={t('editor.toolbar', { label })}
        className="flex flex-wrap gap-1 border-b p-1"
      >
        {FORMATS.map(({ name, Icon, toggle }) => (
          <Button
            key={name}
            type="button"
            variant={active[name] ? 'secondary' : 'ghost'}
            size="icon-sm"
            aria-label={t(`editor.${name}`)}
            aria-pressed={active[name]}
            onClick={() => {
              toggle(editor).run();
            }}
          >
            <Icon aria-hidden />
          </Button>
        ))}
        <LinkButton editor={editor} />
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}

/** Links the selected text to an address. */
function LinkButton({ editor }: { editor: Editor }) {
  const { t } = useTranslation('portfolioAdmin');
  const inputId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [href, setHref] = useState('');
  const [isRefused, setIsRefused] = useState(false);
  const isActive = useEditorState({ editor, selector: (state) => state.editor.isActive('link') });

  const open = (next: boolean) => {
    if (next) {
      const current: unknown = editor.getAttributes('link')['href'];
      setHref(typeof current === 'string' ? current : '');
      setIsRefused(false);
    }
    setIsOpen(next);
  };

  const apply = () => {
    if (!isSafeLink(href)) {
      setIsRefused(true);
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
    setIsOpen(false);
  };

  return (
    <Popover open={isOpen} onOpenChange={open}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={isActive ? 'secondary' : 'ghost'}
          size="icon-sm"
          aria-label={t('editor.link')}
          aria-pressed={isActive}
        >
          <LinkIcon aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent>
        <label htmlFor={inputId} className="font-medium">
          {t('editor.linkAddress')}
        </label>
        <Input
          id={inputId}
          type="url"
          value={href}
          autoComplete="off"
          aria-invalid={isRefused}
          onChange={(event) => {
            setHref(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              // Applies the link rather than saving the whole form.
              event.preventDefault();
              apply();
            }
          }}
        />
        {isRefused && (
          <p role="alert" className="text-destructive">
            {t('editor.linkInvalid')}
          </p>
        )}
        <div className="flex justify-end gap-2">
          {isActive && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                editor.chain().focus().extendMarkRange('link').unsetLink().run();
                setIsOpen(false);
              }}
            >
              {t('editor.linkRemove')}
            </Button>
          )}
          <Button type="button" size="sm" onClick={apply}>
            {t('editor.linkApply')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
