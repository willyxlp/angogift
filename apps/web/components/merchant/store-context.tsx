'use client';
import { createContext, useContext } from 'react';

export const StoreContext = createContext<{ store: any; reload: () => void }>({ store: null, reload: () => {} });
export const useStore = () => useContext(StoreContext);
