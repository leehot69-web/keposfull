
import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';

export function useLiveQuery<T>(querier: () => Promise<T> | T, deps: any[] = []): T | undefined {
  const [value, setValue] = useState<T | undefined>(undefined);

  useEffect(() => {
    // liveQuery expects a function that returns a result or a promise
    const observable = liveQuery(querier);
    const subscription = observable.subscribe({
      next: (val) => {
        setValue(val);
      },
      error: (err) => {
        console.error("LiveQuery Error:", err);
      }
    });
    return () => {
      subscription.unsubscribe();
    };
  }, deps);

  return value;
}
