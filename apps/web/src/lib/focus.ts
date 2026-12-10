/**
 * Whether a field that just saved may take the focus back: only while the
 * focus is still in `home` (the editor, its buttons), on a toast (Retry),
 * or nowhere (what had it left the page). Once the user has gone on to
 * another field during the save, taking it would close that field if
 * empty, or send what it holds.
 */
export function focusStayed(home: Element | null | undefined): boolean {
  const focus = document.activeElement;
  return (
    !focus ||
    focus === document.body ||
    !!home?.contains(focus) ||
    !!focus.closest('[data-sonner-toaster]')
  );
}
