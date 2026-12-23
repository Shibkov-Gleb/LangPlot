import { GuestSessionResponse } from '@langplot/shared';
import { api } from './api';
import { visitReady, visitHeaders } from './acquisition';
let starting: Promise<{ guest: boolean }> | undefined;
async function openSession() {
  await visitReady();
  const open = () =>
    api('/guest/start', GuestSessionResponse, {
      method: 'POST',
      body: '{}',
      headers: visitHeaders(),
    });
  if (navigator.locks) return await navigator.locks.request('langplot-guest-start', open);
  return open();
}
export function openGuest() {
  starting ??= openSession().finally(() => {
    starting = undefined;
  });
  return starting;
}
