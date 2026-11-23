'use client';
import { useLayoutEffect, useEffect } from 'react';
import { SessionResponse } from '@langplot/shared';
import { api } from '@/lib/api';
import { applyMotionPreference, motionStorageKey } from '@/lib/preferences';
export function PreferencesController() {
  useEffect(() => {
    if (!['/', '/subscription'].includes(window.location.pathname)) return;
    let live = true;
    void api('/session', SessionResponse)
      .then(({ user }) => {
        if (live && user) applyMotionPreference(user.reducedMotion);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  useLayoutEffect(() => {
    try {
      applyMotionPreference(localStorage.getItem(motionStorageKey) === 'true');
    } catch {
      /* OS preference still applies through CSS. */
    }
    const sync = (event: StorageEvent) => {
      if (event.key === motionStorageKey) applyMotionPreference(event.newValue === 'true');
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  return null;
}
