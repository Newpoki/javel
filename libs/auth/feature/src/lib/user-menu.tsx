import type { User } from '@javel/auth-data';
import { Button } from '@javel/shared-ui/components/button';
import { Popover, PopoverContent, PopoverTrigger } from '@javel/shared-ui/components/popover';
import { useState, type ReactNode } from 'react';

import { SignOutButton } from './sign-out-button.tsx';
import { UserIdentity } from './user-identity.tsx';

export type UserMenuProps = {
  user: User;
  /** Extra content shown above the sign-out button (e.g. preferences). */
  children?: ReactNode;
};

/** The signed-in user's avatar and name; opens a popover to sign out. */
export function UserMenu({ user, children }: UserMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" className="h-auto max-w-56 px-2 py-1">
          <UserIdentity user={user} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 gap-4 p-4">
        {children}
        <SignOutButton
          className="w-full"
          onSignedOut={() => {
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
