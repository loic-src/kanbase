import { useId, type ReactNode } from 'react';
import { Button } from '../../components/ui/button';

/** One line of the account page: its value and "Edit", or its form. */
export function AccountRow({
  title,
  value,
  editText,
  editLabel,
  editDisabled,
  focusEdit,
  onEdit,
  form,
}: {
  title: string;
  value: ReactNode;
  editText: string;
  /** For screen readers: every row has the same "Edit". */
  editLabel: string;
  editDisabled: boolean;
  /** The form was just closed: the focus comes back to "Edit". */
  focusEdit: boolean;
  onEdit: () => void;
  /** Takes the value's place while the row is open. */
  form: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-x-4 gap-y-1 border-t border-line px-6 py-4 max-[480px]:grid-cols-1 max-[480px]:px-4"
    >
      <h2
        id={titleId}
        className="m-0 text-sm/7 font-semibold text-ink-muted max-[480px]:text-xs/5"
      >
        {title}
      </h2>
      {form ?? (
        <div className="flex min-w-0 items-center gap-3">
          <span className="min-w-0 flex-1 truncate text-sm/7">{value}</span>
          <Button
            size="sm"
            aria-label={editLabel}
            disabled={editDisabled}
            autoFocus={focusEdit}
            onClick={onEdit}
          >
            {editText}
          </Button>
        </div>
      )}
    </section>
  );
}
