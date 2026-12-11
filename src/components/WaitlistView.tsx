'use client';
import { useEffect } from 'react';
import { attribute } from '@/lib/attribution';

/**
 * Counts one waitlist page view and where it came from, so admins can see view-to-signup conversion.
 * No cookies or storage. Reloads are skipped so refreshing doesn't inflate the count.
 */
export default function WaitlistView() {
  useEffect(() => {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (nav?.type === 'reload') return;
    const body = JSON.stringify(attribute(location.search, document.referrer, location.hostname));
    const sent = navigator.sendBeacon?.('/api/waitlist-view', new Blob([body], { type: 'application/json' }));
    if (!sent) fetch('/api/waitlist-view', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } }).catch(() => {});
  }, []);
  return null;
}
