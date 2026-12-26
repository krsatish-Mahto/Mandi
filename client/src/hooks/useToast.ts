import { createContext, useContext } from 'react';

export type Notice = { message: string; kind: 'success' | 'error' | 'info' };
export const ToastContext = createContext<(message: string, kind?: Notice['kind']) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

