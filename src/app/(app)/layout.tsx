import { redirect } from 'next/navigation';
import { TopBar } from '@/components/top-bar';
import { currentAccountId } from '@/app/actions/session';

/**
 * Authenticated layout.
 *
 * AR-1: this is the real guard for page navigation. The middleware only checks
 * that a session cookie is present — it runs in the edge runtime where the
 * database driver is unavailable — so validation happens here, where a forged or
 * expired cookie is rejected.
 */
export default async function AppLayout({ children }: { readonly children: React.ReactNode }) {
  const accountId = await currentAccountId();
  if (!accountId) redirect('/login');

  return (
    <div className="mx-auto min-h-screen max-w-6xl bg-surface-muted">
      <TopBar />
      {children}
    </div>
  );
}
