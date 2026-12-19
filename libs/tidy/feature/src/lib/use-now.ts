import { useEffect, useState } from 'react';

const MINUTE = 60 * 1000;

/** The current time, kept up to date: the bars empty while a page stays open. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const update = () => {
      setNow(new Date());
    };
    const timer = setInterval(update, MINUTE);
    // Timers sleep with the phone.
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  return now;
}
