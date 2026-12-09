import { useState } from 'react';

/**
 * Counts the openings of a dialog: used as a key, it gives a fresh form
 * (or a fresh request state) each time, kept while the dialog fades out.
 */
export function useOpenings(open: boolean): number {
  const [openings, setOpenings] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOpenings((count) => count + 1);
  }
  return openings;
}
