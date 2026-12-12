'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { api, getToken } from '@/lib/api';

/** Sends each user to the right place: admins to /admin, store staff to /merchant. */
export default function Home() {
  const router = useRouter();
  useEffect(() => {
    if (!getToken()) return router.replace('/login');
    api('/auth/me')
      .then((me) => router.replace(me.role === 'ADMIN' ? '/admin' : '/merchant'))
      .catch(() => router.replace('/login'));
  }, [router]);
  return <div className="empty">A carregar…</div>;
}
