import { ChevronRightIcon } from 'lucide-react';

export type AdminRowProps = {
  name: string;
  /** What else to tell about it, below its name. */
  details: readonly string[];
  onEdit: () => void;
};

/** A room or a task of the catalogue, opening its form. */
export function AdminRow({ name, details, onEdit }: AdminRowProps) {
  return (
    <li className="relative flex items-center gap-3 px-2 py-3 transition-colors hover:bg-muted/50 has-[button:focus-visible]:ring-3 has-[button:focus-visible]:ring-ring/50">
      <div className="min-w-0 flex-1">
        <h2 className="font-medium break-words">
          {/* The button covers the whole row. */}
          <button
            type="button"
            className="cursor-pointer text-left outline-none after:absolute after:inset-0"
            onClick={onEdit}
          >
            {name}
          </button>
        </h2>
        {details.map((detail) => (
          <p key={detail} className="text-sm text-muted-foreground">
            {detail}
          </p>
        ))}
      </div>
      <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </li>
  );
}
