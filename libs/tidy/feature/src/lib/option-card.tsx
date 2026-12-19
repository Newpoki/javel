import { Switch } from '@javel/shared-ui/components/switch';
import { cn } from '@javel/shared-utils';
import { useId, type ReactNode, type Ref } from 'react';

export type OptionCardProps = {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** Button at the top right, while it is switched on. */
  action?: ReactNode;
  switchRef?: Ref<HTMLButtonElement>;
  /** What it opens on once switched on. */
  children: ReactNode;
};

/** A card of a list to switch on, anywhere on its label, which then opens on its fields. */
export function OptionCard({
  label,
  checked,
  onCheckedChange,
  action,
  switchRef,
  children,
}: OptionCardProps) {
  const id = useId();

  return (
    <li
      className={cn(
        'rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10 transition-shadow',
        checked && 'ring-foreground/30',
      )}
    >
      <div className="flex items-center">
        <label
          htmlFor={id}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 p-4 select-none"
        >
          <Switch id={id} ref={switchRef} checked={checked} onCheckedChange={onCheckedChange} />
          <span className="line-clamp-2 min-w-0 flex-1 font-medium break-words">{label}</span>
        </label>
        {checked && action !== undefined && <div className="shrink-0 pr-4">{action}</div>}
      </div>
      {checked && (
        <div className="flex animate-in flex-col gap-4 px-4 pb-4 fade-in-0 slide-in-from-top-1">
          {children}
        </div>
      )}
    </li>
  );
}
