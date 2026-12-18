import { RichText } from '@javel/portfolio-experiences-feature';
import { richTextToPlainText, type RichTextDocument } from '@javel/portfolio-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { EyeIcon, PencilIcon } from 'lucide-react';
import { useState } from 'react';

import { FieldShell } from './fields.tsx';
import { useFieldContext } from './form-context.ts';
import { RichTextEditor } from './rich-text-editor.tsx';

/** A formatted text, which can be seen as the portfolio will show it. */
export function RichTextField({ label }: { label: string }) {
  const { t } = useTranslation('portfolioAdmin');
  const field = useFieldContext<RichTextDocument>();
  const [isPreview, setIsPreview] = useState(false);
  const { value } = field.state;
  const Icon = isPreview ? PencilIcon : EyeIcon;

  return (
    <FieldShell label={label} isEmpty={richTextToPlainText(value).trim() === ''}>
      {(control) => (
        <>
          {isPreview && <RichText document={value} className="rounded-lg border p-3 text-sm" />}
          {/* Hidden rather than removed, to keep the cursor and what can be undone. */}
          <div hidden={isPreview}>
            <RichTextEditor
              {...control}
              label={label}
              initialValue={value}
              onChange={field.handleChange}
              onBlur={field.handleBlur}
            />
          </div>
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setIsPreview(!isPreview);
              }}
            >
              <Icon aria-hidden />
              {t(isPreview ? 'editor.edit' : 'editor.preview')}
            </Button>
          </div>
        </>
      )}
    </FieldShell>
  );
}
