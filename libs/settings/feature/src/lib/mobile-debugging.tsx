import { useTranslation } from '@javel/shared-i18n';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@javel/shared-ui/components/card';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

const COMMAND = 'pnpm dev --host';
/** The codes last a minute: how often to ask for another, in milliseconds. */
const RENEWAL_INTERVAL = 45_000;

const answerSchema = z.object({
  /** SVG image, `null` when the servers run without `--host`. */
  qrCode: z.string().nullable(),
});

/** Asks the development server for a QR code; it refuses everyone but the admins. */
async function fetchQrCode() {
  const response = await fetch('/__phone');
  if (!response.ok) {
    throw new Error(`The development server answered ${String(response.status)}`);
  }
  return answerSchema.parse(await response.json());
}

/**
 * How to open the application on a phone, signed in as on this computer. Only for development
 * servers (see `@javel/shared-dev-server`); shows nothing to those they refuse.
 */
export function MobileDebugging() {
  const { t } = useTranslation('settings');
  const { data, isError } = useQuery({
    queryKey: ['settings', 'phone-qr-code'],
    queryFn: fetchQrCode,
    refetchInterval: RENEWAL_INTERVAL,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });

  if (data === undefined || isError) {
    return null;
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t('mobileDebugging.title')}</h2>
        </CardTitle>
        <CardDescription>{t('mobileDebugging.description')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-3 text-sm">
        <p>{t('mobileDebugging.command')}</p>
        <code className="rounded-md bg-muted px-2 py-1 font-mono">{COMMAND}</code>
        {data.qrCode !== null && (
          <>
            <p>{t('mobileDebugging.scan')}</p>
            <img
              src={`data:image/svg+xml,${encodeURIComponent(data.qrCode)}`}
              alt={t('mobileDebugging.qrCode')}
              className="size-56 rounded-md"
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
