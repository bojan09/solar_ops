'use client';
// Signed-in app: uncaught errors and unhandled promise rejections go to the built-in error log.
import { useEffect } from 'react';
import { reportError } from '@/lib/report';

export function ErrorReporter() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => reportError('error', e.error ?? e.message);
    const onRejection = (e: PromiseRejectionEvent) => reportError('rejection', e.reason);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => { window.removeEventListener('error', onError); window.removeEventListener('unhandledrejection', onRejection); };
  }, []);
  return null;
}
