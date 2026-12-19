import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@javel/shared-ui/components/card';
import { getRouteApi, Link } from '@javel/tidy-router';

const route = getRouteApi('/_authenticated/houses/$houseId/rooms/$roomId');

/** Shown for a room that does not exist or belongs to someone else. */
export function RoomNotFound() {
  const { t } = useTranslation('tidy');
  const { houseId } = route.useParams();

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>
          <h1>{t('room.notFound.title')}</h1>
        </CardTitle>
        <CardDescription>{t('room.notFound.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" asChild>
          <Link to="/houses/$houseId" params={{ houseId }}>
            {t('room.back')}
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
