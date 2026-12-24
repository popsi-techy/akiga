'use client';

import * as React from 'react';

/**
 * A number that goes up when the person comes back to this tab, or when another tab saves something.
 * Put it in a dependency list to work a figure out again, so no page needs a refresh button.
 */
export function useReturnToPage(): number {
  const [returns, setReturns] = React.useState(0);
  React.useEffect(() => {
    let timer: number | undefined;
    // Coming back fires both focus and visibilitychange, and one save can touch several keys: count it once.
    const back = () => {
      if (document.visibilityState === 'hidden') return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setReturns((n) => n + 1), 100);
    };
    window.addEventListener('focus', back);
    window.addEventListener('storage', back);
    document.addEventListener('visibilitychange', back);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', back);
      window.removeEventListener('storage', back);
      document.removeEventListener('visibilitychange', back);
    };
  }, []);
  return returns;
}
