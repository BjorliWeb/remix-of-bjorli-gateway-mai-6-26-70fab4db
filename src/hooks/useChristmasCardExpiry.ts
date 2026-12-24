import { useEffect, useState } from 'react';
import { CHRISTMAS_CARD_EXPIRES_AT } from '@/lib/openingHours/seasonView';

/** Re-render an already-open page at the approved Oslo cutoff. */
export const useChristmasCardExpiry = () => {
  const [, setExpired] = useState(false);
  useEffect(() => {
    const remaining = CHRISTMAS_CARD_EXPIRES_AT - Date.now();
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => setExpired(true), remaining);
    return () => window.clearTimeout(timer);
  }, []);
};
