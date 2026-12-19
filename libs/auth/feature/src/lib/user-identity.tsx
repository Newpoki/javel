import type { User } from '@javel/auth-data';
import { Avatar, AvatarFallback, AvatarImage } from '@javel/shared-ui/components/avatar';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { cn } from '@javel/shared-utils';
import type { ComponentProps } from 'react';

/** Up to two initials, shown while the avatar loads or when there is none. */
function initials(name: string): string {
  return name
    .split(/\s+/u)
    .filter((part) => part !== '')
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toLocaleUpperCase();
}

export type UserAvatarProps = ComponentProps<typeof Avatar> & {
  user: Pick<User, 'name' | 'image'>;
};

/** Avatar of the user's Google account; decorative, their name goes next to it. */
export function UserAvatar({ user, ...props }: UserAvatarProps) {
  return (
    <Avatar {...props}>
      {/* Google serves profile pictures only without a referrer. */}
      <AvatarImage src={user.image ?? undefined} alt="" referrerPolicy="no-referrer" />
      <AvatarFallback>{initials(user.name)}</AvatarFallback>
    </Avatar>
  );
}

export type UserIdentityProps = {
  user: Pick<User, 'name' | 'image'>;
  /** Shown below the name, e.g. their email. */
  description?: string | undefined;
  className?: string;
};

/** Avatar of the user's Google account next to their full name. */
export function UserIdentity({ user, description, className }: UserIdentityProps) {
  return (
    <span className={cn('flex min-w-0 items-center gap-2', className)}>
      <UserAvatar user={user} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium">{user.name}</span>
        {description !== undefined && (
          <span className="truncate text-xs text-muted-foreground">{description}</span>
        )}
      </span>
    </span>
  );
}

/** Placeholder of {@link UserIdentity} while the session loads. */
export function UserIdentitySkeleton({ className }: { className?: string }) {
  return (
    <span className={cn('flex min-w-0 items-center gap-2', className)}>
      <Skeleton className="size-8 shrink-0 rounded-full" />
      <Skeleton className="h-4 w-28" />
    </span>
  );
}
