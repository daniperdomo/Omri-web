import { createContext, useContext } from 'react';

export const ErpContext = createContext(null);

export function useErp() {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp debe usarse dentro de <ErpProvider>');
  return ctx;
}
