import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { UserPlusIcon } from 'lucide-react';
import { useState } from 'react';

import { ShareListDrawer } from './share-list-drawer.tsx';

/** Icon button next to the options of a list, opening the drawer which shares it. */
export function ShareListButton({ list }: { list: { id: string } }) {
  const { t } = useTranslation('groceries');
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="ghost"
        size="icon-lg"
        className="shrink-0"
        aria-label={t('share.open')}
        onClick={() => {
          setOpen(true);
        }}
      >
        <UserPlusIcon aria-hidden />
      </Button>
      <ShareListDrawer list={list} open={open} onOpenChange={setOpen} />
    </>
  );
}
