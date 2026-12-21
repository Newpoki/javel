import { useTranslation } from '@javel/shared-i18n';
import { Command } from 'cmdk';
import { cn } from 'cn';
import { CheckIcon, ChevronsUpDownIcon, PlusIcon, SearchIcon } from 'lucide-react';
import {
  useState,
  type ComponentProps,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from 'react';

import { Popover, PopoverContent, PopoverTrigger } from './popover.tsx';

export type ComboboxOption = {
  value: string;
  /** Text shown for the option, and searched. */
  label: string;
  /** Shows the option as a chip with these classes, e.g. its colour, in the list as once chosen. */
  chipClassName?: string | undefined;
  /** The same for colours that no class has. */
  chipStyle?: CSSProperties | undefined;
};

/** Offers to create the option typed when none has that name, whatever its case. */
export type ComboboxCreation = {
  /** Of the name of an option. */
  maxLength: number;
  onCreate: (label: string) => void;
};

const CHIP_CLASS =
  'max-w-full truncate rounded-md bg-secondary px-1.5 py-0.5 text-xs text-secondary-foreground';
const ITEM_CLASS =
  'flex min-h-9 cursor-default items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm select-none data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground';
/** Leaves the focus in the search, to type again after a choice. */
const keepFocus = (event: MouseEvent) => {
  event.preventDefault();
};
/** The value, unlike any option's, of the one creating what is typed. */
const CREATE = 'combobox:create';

type TriggerProps = Pick<
  ComponentProps<'button'>,
  'id' | 'className' | 'disabled' | 'onBlur' | 'aria-label' | 'aria-invalid' | 'aria-describedby'
>;

type ComboboxBaseProps = TriggerProps & {
  options: readonly ComboboxOption[];
  /** Shown while nothing is chosen. */
  placeholder?: string;
};

export type ComboboxProps = ComboboxBaseProps & {
  /** The chosen option; null when there is none. */
  value: string | null;
  onValueChange: (value: string) => void;
};

/** A choice among options, found by typing a part of their name. */
export function Combobox({ value, onValueChange, options, ...props }: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const chosen = options.find((option) => option.value === value);

  return (
    <ComboboxShell
      {...props}
      open={open}
      onOpenChange={setOpen}
      options={options}
      isSelected={(option) => option === value}
      onSelect={(option) => {
        onValueChange(option);
        setOpen(false);
      }}
    >
      {chosen === undefined ? undefined : <span className="truncate">{chosen.label}</span>}
    </ComboboxShell>
  );
}

export type MultiComboboxProps = ComboboxBaseProps & {
  /** The chosen options. */
  values: readonly string[];
  onValuesChange: (values: string[]) => void;
  creation?: ComboboxCreation;
};

/** Any number of choices among options; the list stays open while choosing. */
export function MultiCombobox({ values, onValuesChange, options, ...props }: MultiComboboxProps) {
  const [open, setOpen] = useState(false);
  const chosen = options.filter((option) => values.includes(option.value));

  return (
    <ComboboxShell
      {...props}
      open={open}
      onOpenChange={setOpen}
      options={options}
      multiple
      isSelected={(option) => values.includes(option)}
      onSelect={(option) => {
        onValuesChange(
          values.includes(option)
            ? values.filter((value) => value !== option)
            : [...values, option],
        );
      }}
    >
      {chosen.length === 0 ? undefined : (
        <span className="flex min-w-0 flex-wrap gap-1">
          {chosen.map((option) => (
            <span
              key={option.value}
              className={cn(CHIP_CLASS, option.chipClassName)}
              style={option.chipStyle}
            >
              {option.label}
            </span>
          ))}
        </span>
      )}
    </ComboboxShell>
  );
}

type ComboboxShellProps = ComboboxBaseProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  multiple?: boolean;
  isSelected: (value: string) => boolean;
  onSelect: (value: string) => void;
  creation?: ComboboxCreation | undefined;
  /** What is chosen; the placeholder shows without. */
  children: ReactNode;
};

/** A text as it is searched: without case nor accents. */
const searchKey = (text: string) =>
  text
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

function ComboboxShell({
  open,
  onOpenChange,
  options,
  multiple = false,
  isSelected,
  onSelect,
  creation,
  placeholder,
  className,
  children,
  ...trigger
}: ComboboxShellProps) {
  const { t } = useTranslation('common');
  const [search, setSearch] = useState('');
  const typed = search.trim();
  const canCreate =
    creation !== undefined &&
    typed !== '' &&
    options.every(({ label }) => label.toLowerCase() !== typed.toLowerCase());

  const changeOpen = (next: boolean) => {
    setSearch('');
    onOpenChange(next);
  };

  return (
    // Modal, for its list to scroll even when it opens from a dialog.
    <Popover open={open} onOpenChange={changeOpen} modal>
      <PopoverTrigger
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          'flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-left text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30',
          className,
        )}
        {...trigger}
      >
        {children ?? <span className="truncate text-muted-foreground">{placeholder}</span>}
        <ChevronsUpDownIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-48 gap-0 overflow-hidden p-0"
      >
        <Command
          label={t('combobox.search')}
          filter={(value, text, keywords) =>
            value === CREATE || searchKey(keywords?.join(' ') ?? '').includes(searchKey(text))
              ? 1
              : 0
          }
        >
          <div className="flex items-center gap-2 border-b px-2.5">
            <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <Command.Input
              value={search}
              onValueChange={setSearch}
              maxLength={creation?.maxLength}
              placeholder={t('combobox.search')}
              className="h-10 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
            />
          </div>
          <Command.List
            aria-multiselectable={multiple}
            className="max-h-[min(16rem,calc(var(--radix-popover-content-available-height)-3rem))] overflow-y-auto overscroll-contain p-1"
          >
            <Command.Empty className="py-6 text-center text-sm text-muted-foreground">
              {t('combobox.empty')}
            </Command.Empty>
            {options.map((option) => (
              <Command.Item
                key={option.value}
                value={option.value}
                keywords={[option.label]}
                onSelect={() => {
                  onSelect(option.value);
                }}
                onMouseDown={keepFocus}
                className={ITEM_CLASS}
              >
                {option.chipClassName === undefined && option.chipStyle === undefined ? (
                  option.label
                ) : (
                  <span className={cn(CHIP_CLASS, option.chipClassName)} style={option.chipStyle}>
                    {option.label}
                  </span>
                )}
                {isSelected(option.value) && (
                  <CheckIcon
                    role="img"
                    aria-label={t('combobox.selected')}
                    className="size-4 shrink-0"
                  />
                )}
              </Command.Item>
            ))}
            {canCreate && (
              <Command.Item
                value={CREATE}
                onSelect={() => {
                  creation.onCreate(typed);
                  setSearch('');
                }}
                onMouseDown={keepFocus}
                className={ITEM_CLASS}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <PlusIcon className="size-4 shrink-0" aria-hidden />
                  <span className="truncate">{t('combobox.create', { name: typed })}</span>
                </span>
              </Command.Item>
            )}
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
