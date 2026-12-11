'use client';

import {useEffect} from 'react';
import {useRouter} from 'next/navigation';

export default function StaffAutoRefresh() {
  const router = useRouter();

  useEffect(() => {
    function refresh() {
      if (!document.hidden) router.refresh();
    }

    const timer = window.setInterval(refresh, 4000);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [router]);

  return null;
}
