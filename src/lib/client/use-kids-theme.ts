'use client';

import { useSyncExternalStore } from 'react';

export const AGE_GROUP_STORAGE_KEY = 'nsiq-age-group';

function subscribe(callback: () => void): () => void {
  window.addEventListener('storage', callback);
  return () => window.removeEventListener('storage', callback);
}

function getSnapshot(): boolean {
  return window.localStorage.getItem(AGE_GROUP_STORAGE_KEY) === 'kids';
}

function getServerSnapshot(): boolean {
  return false;
}

export function useKidsTheme(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
