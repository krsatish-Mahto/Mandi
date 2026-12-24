import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { userService } from '../services/userService';

export function useUser(id?: string) {
  const subscribe = useCallback((listener: () => void) =>
    id ? userService.subscribe(id, listener) : () => {}, [id]);
  const getSnapshot = useCallback(() => userService.getSnapshot(id), [id]);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot);

  useEffect(() => {
    if (!id) return;
    const load = () => { void userService.loadUser(id); };
    load();
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, [id]);

  const refresh = useCallback(() => {
    if (id) void userService.loadUser(id, true);
  }, [id]);

  return { snapshot, refresh };
}
