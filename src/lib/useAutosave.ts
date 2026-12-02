import { useEffect, useRef, useState } from 'react';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface AutosaveState {
  status: SaveStatus;
  error: string | null;
}

/**
 * Debounced autosave: 1.5 s after the last change, calls `save()` with the
 * latest value. Exposes "saving" / "saved" / "error" status for the UI.
 */
export function useAutosave<T>(value: T, save: (value: T) => Promise<void>, delayMs = 1500): AutosaveState {
  const [state, setState] = useState<AutosaveState>({ status: 'idle', error: null });
  const isFirstRun = useRef(true);
  const latestValue = useRef(value);
  const saveRef = useRef(save);

  latestValue.current = value;
  saveRef.current = save;

  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false;
      return;
    }

    setState((prev) => (prev.status === 'saving' ? prev : { status: 'idle', error: null }));

    const timer = setTimeout(async () => {
      setState({ status: 'saving', error: null });
      try {
        await saveRef.current(latestValue.current);
        setState({ status: 'saved', error: null });
        setTimeout(() => {
          setState((prev) => (prev.status === 'saved' ? { status: 'idle', error: null } : prev));
        }, 2000);
      } catch (cause) {
        setState({
          status: 'error',
          error: cause instanceof Error ? cause.message : 'Could not save.',
        });
      }
    }, delayMs);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, delayMs]);

  return state;
}
