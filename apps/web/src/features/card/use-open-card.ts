'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useState } from 'react';

/**
 * The card open on a board page: `?card=<id>` in the address, so Back
 * closes it, a reload opens it again and the link can be shared. Closing
 * goes back only when this page opened the card itself; from a link (a
 * new tab, a reload), it takes `?card` out instead, never leaving the page.
 * The address is written with the native History API, which Next follows
 * in useSearchParams: at once, without the server round trip of
 * router.push, which a quick close could beat (Back then left the board).
 */
export function useOpenCard() {
  const pathname = usePathname();
  const fromAddress = useSearchParams().get('card');
  const [cardId, setCardId] = useState(fromAddress);
  const [seen, setSeen] = useState(fromAddress);
  // Whether the card's address was pushed by open(), so Back closes it.
  const [pushed, setPushed] = useState(false);

  // The address changed by itself (Back, Forward): follow it.
  if (fromAddress !== seen) {
    setSeen(fromAddress);
    setCardId(fromAddress);
    if (fromAddress === null) setPushed(false);
  }

  const open = useCallback(
    (id: string) => {
      setPushed(true);
      setCardId(id);
      window.history.pushState(
        null,
        '',
        `${pathname}?card=${encodeURIComponent(id)}`,
      );
    },
    [pathname],
  );

  const close = useCallback(() => {
    setCardId(null);
    if (pushed) {
      setPushed(false);
      window.history.back();
    } else {
      window.history.replaceState(null, '', pathname);
    }
  }, [pathname, pushed]);

  return { cardId, open, close };
}
