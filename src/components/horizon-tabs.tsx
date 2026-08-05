'use client';

/**
 * HorizonTabs — Q11:B, top tab bar rather than a sidebar.
 *
 * Desktop is the primary target (Q10:A) and the Month and Year grids need
 * horizontal width, which a permanent sidebar would spend on navigation used
 * occasionally.
 *
 * Switching horizon PRESERVES the anchor date: viewing 5 August then switching to
 * Week shows the week containing 5 August, not the current week.
 */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Horizon } from '@/shared/period/period';

const TABS: readonly { horizon: Horizon; href: string; label: string }[] = [
  { horizon: 'day', href: '/today', label: 'Today' },
  { horizon: 'week', href: '/week', label: 'Week' },
  { horizon: 'month', href: '/month', label: 'Month' },
  { horizon: 'year', href: '/year', label: 'Year' },
];

/** Search is not a horizon, so it sits apart from the tablist (S8, Unit 2). */
const SEARCH_HREF = '/search';

export function HorizonTabs({ anchorDate }: { readonly anchorDate: string }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Time horizon"
      data-testid="horizon-tabs"
      className="border-b border-line bg-surface"
    >
      <ul role="tablist" className="flex flex-wrap gap-1 px-4">
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <li key={tab.horizon} role="presentation">
              <Link
                role="tab"
                aria-selected={active}
                href={`${tab.href}?date=${anchorDate}`}
                data-testid={`horizon-tab-${tab.horizon}`}
                className={[
                  'inline-block border-b-2 px-4 py-3 text-sm',
                  active
                    ? 'border-accent font-semibold text-accent'
                    : 'border-transparent text-ink-muted hover:text-ink',
                ].join(' ')}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}

        <li role="presentation" className="ml-auto">
          <Link
            href="/data"
            data-testid="nav-data-link"
            className={[
              'inline-block border-b-2 px-4 py-3 text-sm',
              pathname === '/data'
                ? 'border-accent font-semibold text-accent'
                : 'border-transparent text-ink-muted hover:text-ink',
            ].join(' ')}
          >
            Your data
          </Link>
        </li>

        <li role="presentation">
          <Link
            href={SEARCH_HREF}
            data-testid="nav-search-link"
            className={[
              'inline-block border-b-2 px-4 py-3 text-sm',
              pathname === SEARCH_HREF
                ? 'border-accent font-semibold text-accent'
                : 'border-transparent text-ink-muted hover:text-ink',
            ].join(' ')}
          >
            Search
          </Link>
        </li>
      </ul>
    </nav>
  );
}
