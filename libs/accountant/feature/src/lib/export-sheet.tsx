import { exportFailureOf, useExportAccount, useTags } from '@javel/accountant-data';
import { getRouteApi, useRouter, useSearch } from '@javel/accountant-router';
import {
  countLines,
  EXPORT_NAME_MAX_LENGTH,
  exportMonths,
  exportNotes,
  GOOGLE_EXPORT_SCOPE,
  monthOf,
  PERIOD_PRESETS,
  presetPeriod,
  type AccountDetail,
  type ExportBody,
  type ExportChoices,
  type ExportMonth,
  type ExportRefusal,
  type ExportResult,
} from '@javel/accountant-utils';
import { useGoogleConsent } from '@javel/auth-data';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { DateRangePicker } from '@javel/shared-ui/components/date-range-picker';
import { Field, FieldDescription, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import { Sheet, SheetForm } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { CircleCheckIcon, ExternalLinkIcon, InfoIcon, TriangleAlertIcon } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

import { ExportOverwriteDialog } from './export-overwrite-dialog.tsx';
import { ExportPreview } from './export-preview.tsx';
import { KindFilter } from './kind-filter.tsx';
import { TagFilter } from './tag-filter.tsx';
import { useToday } from './use-today.ts';

const route = getRouteApi('/_authenticated/accounts/$accountId');

/** An export waiting in the address of the page, for the user coming back from Google. */
type Resumed = ExportChoices & { documentName?: string | undefined };

/** The address of the main page of an account, the one Google leads back to; empty on the others. */
const useAccountSearch = () => useSearch({ strict: false });

/** Whether the user comes back from Google with an export to finish: it opens at once. */
export function useIsExportResumed(): boolean {
  const search = useAccountSearch();
  return search.export !== undefined;
}

export type ExportSheetProps = {
  account: AccountDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** The export of an account to Google Sheets, in a drawer. */
export function ExportSheet({ account, open, onOpenChange }: ExportSheetProps) {
  const search = useAccountSearch();
  const navigate = route.useNavigate();
  const [resumed] = useState(search.export);
  const [refused] = useState(search.error !== undefined);
  /** Forgets the export waiting in the address, once done with. */
  const close = () => {
    onOpenChange(false);
    if (search.export !== undefined || search.error !== undefined) {
      void navigate({
        search: ({ view }) => ({ view }),
        replace: true,
      });
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(opened) => {
        if (opened) {
          onOpenChange(true);
        } else {
          close();
        }
      }}
    >
      <ExportFlow account={account} resumed={resumed} refused={refused} onClose={close} />
    </Sheet>
  );
}

type ExportFlowProps = {
  account: AccountDetail;
  resumed: Resumed | undefined;
  /** Whether the user, coming back from Google, refused access. */
  refused: boolean;
  onClose: () => void;
};

function Notice({ tone, children }: { tone: 'info' | 'warning' | 'success'; children: ReactNode }) {
  const Icon = { info: InfoIcon, warning: TriangleAlertIcon, success: CircleCheckIcon }[tone];
  return (
    <p
      className={
        tone === 'warning'
          ? 'flex gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive'
          : 'flex gap-2 rounded-lg bg-muted p-3 text-sm'
      }
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/**
 * The steps of an export: choosing what to export, previewing the sheets that Google will get,
 * then what was written. Months already exported are only replaced once the user agrees.
 */
function ExportFlow({ account, resumed, refused, onClose }: ExportFlowProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const today = useToday();
  const router = useRouter();
  const tags = useTags(account.id);
  const nameId = useId();
  const exportAccount = useExportAccount(account.id);
  const consent = useGoogleConsent();
  const labels: ExportBody['labels'] = {
    incomeTitle: t('export.sheet.incomeTitle'),
    openingBalance: t('export.sheet.openingBalance'),
    incomeTotal: t('export.sheet.incomeTotal'),
    expenseTitle: t('export.sheet.expenseTitle'),
    expenseTotal: t('export.sheet.expenseTotal'),
    transferTitle: t('export.sheet.transferTitle'),
    transferTotal: t('export.sheet.transferTotal'),
    grandTotal: t('export.sheet.grandTotal'),
  };

  const [choices, setChoices] = useState<ExportChoices>(
    () => resumed ?? { ...monthOf(today), kind: 'ALL', tagIds: [] },
  );
  const [documentName, setDocumentName] = useState(
    resumed?.documentName ??
      (account.role === 'owner'
        ? t('export.defaultName', { name: account.name })
        : t('export.defaultNameOfOwner', { name: account.name, owner: account.holder.name })),
  );
  /** Whether a document is to be created: before the first export, or once it was deleted. */
  const [isNewDocument, setIsNewDocument] = useState(!account.hasExportDocument);
  const [isDocumentMissing, setIsDocumentMissing] = useState(false);
  /** What the preview shows, kept as it is to be sent. */
  const [months, setMonths] = useState<ExportMonth[] | null>(() =>
    resumed === undefined ? null : exportMonths(account, resumed, locale),
  );
  const [conflict, setConflict] = useState<
    Extract<ExportRefusal, { code: 'MONTHS_ALREADY_EXPORTED' }>['months'] | null
  >(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [isSending, setIsSending] = useState(false);

  // Without those deleted from another device.
  const tagIds = choices.tagIds.filter((tagId) => tags.some(({ id }) => id === tagId));
  const name = documentName.trim();
  const canPreview = !isNewDocument || name.length > 0;

  const askGoogle = () => {
    const search = {
      export: { ...choices, tagIds, ...(isNewDocument ? { documentName: name } : {}) },
    };
    const { href } = router.buildLocation({
      to: '/accounts/$accountId',
      params: { accountId: account.id },
      search,
    });
    consent.mutate(
      { scope: GOOGLE_EXPORT_SCOPE, returnTo: href },
      {
        onError: () => {
          toast.error(t('export.failed'));
        },
      },
    );
  };

  const send = async (sent: readonly ExportMonth[], overwrite: string[]) => {
    if (isSending) {
      return;
    }
    setIsSending(true);
    try {
      const outcome = await exportAccount.mutateAsync({
        months: [...sent],
        locale,
        kind: choices.kind,
        labels,
        overwrite,
        ...(isNewDocument ? { newDocumentName: name } : {}),
      });
      if ('code' in outcome) {
        if (outcome.code === 'GOOGLE_PERMISSION_REQUIRED') {
          askGoogle();
          // The page is about to leave for Google.
          return;
        }
        if (outcome.code === 'DOCUMENT_MISSING') {
          setIsNewDocument(true);
          setIsDocumentMissing(true);
          setMonths(null);
        } else {
          setConflict(outcome.months);
        }
      } else {
        setConflict(null);
        setResult(outcome);
      }
    } catch (error) {
      const failure = exportFailureOf(error);
      toast.error(
        failure?.step === undefined ? t('export.failed') : t(`export.failedAt.${failure.step}`),
        failure?.reason === undefined
          ? {}
          : { description: t('export.googleSaid', { reason: failure.reason }) },
      );
    }
    setIsSending(false);
  };

  if (result !== null) {
    const titleOf = (month: string) =>
      months?.find((other) => other.month === month)?.title ?? month;
    return (
      <SheetForm
        title={t('export.doneTitle')}
        description={t('export.doneDescription')}
        onSubmit={onClose}
        footer={
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
            <Button type="submit" variant="outline" size="lg">
              {t('export.close')}
            </Button>
            <Button size="lg" asChild>
              <a href={result.url} target="_blank" rel="noreferrer">
                <ExternalLinkIcon aria-hidden />
                {t('export.openDocument')}
              </a>
            </Button>
          </div>
        }
      >
        {result.added.length > 0 && (
          <Notice tone="success">
            {t('export.added', {
              count: result.added.length,
              months: result.added.map(titleOf).join(', '),
            })}
          </Notice>
        )}
        {result.replaced.length > 0 && (
          <Notice tone="success">
            {t('export.replaced', {
              count: result.replaced.length,
              months: result.replaced.map(titleOf).join(', '),
            })}
          </Notice>
        )}
        {!result.verified && <Notice tone="warning">{t('export.notVerified')}</Notice>}
        {!result.locked && <Notice tone="warning">{t('export.notLocked')}</Notice>}
      </SheetForm>
    );
  }

  if (months !== null) {
    const notes = exportNotes(account, { ...choices, tagIds }, today);
    const isPending = isSending || consent.isPending || consent.isSuccess;
    return (
      <>
        <SheetForm
          title={t('export.previewTitle')}
          description={t('export.previewDescription')}
          onSubmit={() => {
            void send(months, []);
          }}
          footer={
            <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={isPending}
                onClick={() => {
                  setMonths(null);
                }}
              >
                {t('export.back')}
              </Button>
              <Button type="submit" size="lg" disabled={isPending}>
                {consent.isPending || consent.isSuccess
                  ? t('export.redirecting')
                  : isSending
                    ? t('export.sending')
                    : t('export.submit')}
              </Button>
            </div>
          }
        >
          {resumed !== undefined && !refused && <Notice tone="info">{t('export.granted')}</Notice>}
          {refused && <Notice tone="warning">{t('export.refused')}</Notice>}
          <p className="text-sm text-muted-foreground">
            {t('export.summary', { count: countLines(months), sheets: months.length })}
            {notes.upcoming > 0 && ` ${t('export.upcoming', { count: notes.upcoming })}`}
          </p>
          {notes.leftOut > 0 && (
            <Notice tone="info">{t('export.leftOut', { count: notes.leftOut })}</Notice>
          )}
          <ExportPreview months={months} kind={choices.kind} labels={labels} />
          <p className="text-sm text-muted-foreground">
            {isNewDocument ? t('export.createsDocument', { name }) : t('export.completesDocument')}
          </p>
        </SheetForm>
        <ExportOverwriteDialog
          conflict={conflict}
          months={months}
          pending={isSending}
          onCancel={() => {
            setConflict(null);
          }}
          onConfirm={() => {
            void send(
              months,
              (conflict ?? []).map(({ month }) => month),
            );
          }}
        />
      </>
    );
  }

  return (
    <SheetForm
      title={t('export.title')}
      description={t('export.description')}
      onSubmit={() => {
        if (canPreview) {
          setMonths(exportMonths(account, { ...choices, tagIds }, locale));
        }
      }}
      footer={
        <Button type="submit" size="lg" className="w-full" disabled={!canPreview}>
          {t('export.preview')}
        </Button>
      }
    >
      {isDocumentMissing && <Notice tone="warning">{t('export.documentMissing')}</Notice>}
      <DateRangePicker
        label={t('period.label')}
        value={choices}
        onChange={(period) => {
          setChoices({ ...choices, ...period });
        }}
        presets={PERIOD_PRESETS.map((preset) => ({
          key: preset,
          label: t(`period.${preset}`),
          range: presetPeriod(preset, today),
        }))}
      />
      <KindFilter
        value={choices.kind}
        onChange={(kind) => {
          setChoices({ ...choices, kind });
        }}
      />
      {tags.length > 0 && (
        <TagFilter
          tags={tags}
          value={tagIds}
          onChange={(chosen) => {
            setChoices({ ...choices, tagIds: chosen });
          }}
        />
      )}
      {isNewDocument && (
        <Field>
          <FieldLabel htmlFor={nameId}>{t('export.documentName')}</FieldLabel>
          <Input
            id={nameId}
            className="h-10"
            autoComplete="off"
            maxLength={EXPORT_NAME_MAX_LENGTH}
            value={documentName}
            onChange={(event) => {
              setDocumentName(event.target.value);
            }}
          />
          <FieldDescription>{t('export.documentNameHint')}</FieldDescription>
        </Field>
      )}
    </SheetForm>
  );
}
