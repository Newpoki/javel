import { useAccountantEvents, useDeleteTag, useTags } from '@javel/accountant-data';
import { getRouteApi, Link } from '@javel/accountant-router';
import type { TagSummary } from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { FloatingActionButton } from '@javel/shared-ui/components/floating-action-button';
import { OptionsMenu } from '@javel/shared-ui/components/options-menu';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { ArrowLeftIcon, PlusIcon, TagsIcon } from 'lucide-react';
import { useState } from 'react';

import { TagChip } from './tag-chip.tsx';
import { EditTagForm, NewTagForm } from './tag-form.tsx';
import { useOpenAccount } from './use-open-account.ts';

const route = getRouteApi('/_authenticated/accounts/$accountId_/tags');

/** The tags of an account and how many transactions have each; the floating button adds one. */
export function TagsPage() {
  const { t } = useTranslation('accountant');
  const { accountId } = route.useParams();
  const account = useOpenAccount(accountId);
  useAccountantEvents();
  const tags = useTags(accountId);
  const [adding, setAdding] = useState(false);

  return (
    <div className="flex flex-col gap-6 pb-24">
      <header className="flex items-start gap-1">
        <Button variant="ghost" size="icon-lg" className="-ml-2 shrink-0" asChild>
          <Link
            to="/accounts/$accountId"
            params={{ accountId }}
            aria-label={t('tags.back', { name: account.name })}
          >
            <ArrowLeftIcon aria-hidden />
          </Link>
        </Button>
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="text-2xl font-semibold">{t('tags.title')}</h1>
          <p className="text-sm break-words text-muted-foreground">{account.name}</p>
        </div>
      </header>

      {tags.length === 0 ? (
        <Card className="items-center text-center">
          <TagsIcon className="size-10 text-muted-foreground" aria-hidden />
          <CardHeader className="w-full">
            <CardTitle>
              <h2>{t('tags.empty.title')}</h2>
            </CardTitle>
            <CardDescription>{t('tags.empty.description')}</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Card className="gap-0 py-0">
          <ul className="divide-y">
            {tags.map((tag) => (
              <li key={tag.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
                <div className="flex min-w-0 flex-1">
                  <TagChip tag={tag} className="px-2 py-1 text-sm" />
                </div>
                <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                  {t('tags.transactions', { count: tag.transactionCount })}
                </span>
                <TagMenu accountId={accountId} tag={tag} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <FloatingActionButton
        aria-label={t('tags.add')}
        onClick={() => {
          setAdding(true);
        }}
      >
        <PlusIcon aria-hidden />
      </FloatingActionButton>
      <Sheet open={adding} onOpenChange={setAdding}>
        <NewTagForm
          accountId={accountId}
          onDone={() => {
            setAdding(false);
          }}
        />
      </Sheet>
    </div>
  );
}

/** Button opening the options of a tag: edit it or delete it. */
function TagMenu({ accountId, tag }: { accountId: string; tag: TagSummary }) {
  const { t } = useTranslation('accountant');
  const deleteTag = useDeleteTag(accountId);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const confirmDeletion = async () => {
    try {
      await deleteTag.mutateAsync(tag.id);
    } catch {
      toast.error(t('tags.deleteFailed'));
    }
  };

  return (
    <>
      <OptionsMenu
        label={t('tags.menu', { name: tag.name })}
        description={t('tags.menuDescription')}
        edit={{
          label: t('tags.edit'),
          onSelect: () => {
            setEditing(true);
          },
        }}
        remove={{
          label: t('tags.delete'),
          onSelect: () => {
            setDeleting(true);
          },
        }}
      />
      <Sheet open={editing} onOpenChange={setEditing}>
        <EditTagForm
          accountId={accountId}
          tag={tag}
          onDone={() => {
            setEditing(false);
          }}
        />
      </Sheet>
      <ConfirmDeleteDialog
        title={t('tags.deleteTitle', { name: tag.name })}
        description={
          tag.transactionCount === 0
            ? t('tags.deleteUnused')
            : t('tags.deleteDescription', { count: tag.transactionCount })
        }
        open={deleting}
        onOpenChange={setDeleting}
        pending={deleteTag.isPending}
        onConfirm={() => {
          void confirmDeletion();
        }}
      />
    </>
  );
}
