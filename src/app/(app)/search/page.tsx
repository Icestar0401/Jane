/**
 * Search page — completes story S8.
 *
 * SR-5: a blank query with no tag filter shows a prompt, not every entry.
 * SR-6: no matches shows a clear empty state, not a blank screen.
 *
 * Query and tag live in the URL so a search is linkable and survives a refresh.
 */
import Link from 'next/link';
import { journalService } from '@/features/journal/journal-service';
import { HorizonTabs } from '@/components/horizon-tabs';
import { MoodBadge } from '@/features/journal/components/mood-selector';
import { todayIso } from '@/shared/period/period-component';

export const metadata = { title: 'Search — Daily Planner' };

export default async function SearchPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ q?: string; tag?: string }>;
}) {
  const params = await searchParams;
  const query = (params.q ?? '').slice(0, 200);
  const tag = params.tag ? params.tag.toLowerCase() : null;

  const [results, allTags] = await Promise.all([
    journalService.search(query, tag),
    journalService.listAllTags(),
  ]);

  const searched = query.trim() !== '' || tag !== null;

  return (
    <>
      <HorizonTabs anchorDate={todayIso()} />

      <main data-testid="search-page" className="space-y-4 p-4">
        <h1 className="text-sm font-semibold">Search your journal</h1>

        <form method="get" action="/search" className="flex flex-wrap gap-2">
          <label className="flex-1">
            <span className="sr-only">Search text</span>
            <input
              type="search"
              name="q"
              defaultValue={query}
              maxLength={200}
              placeholder="Search what you have written…"
              data-testid="search-bar-input"
              className="w-full rounded border border-line px-3 py-2 text-sm"
            />
          </label>
          {tag ? <input type="hidden" name="tag" value={tag} /> : null}
          <button
            type="submit"
            data-testid="search-submit-button"
            className="rounded bg-accent px-3 py-2 text-sm font-medium text-white"
          >
            Search
          </button>
        </form>

        {allTags.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1 text-xs">
            <span className="text-ink-muted">Filter by tag:</span>
            {allTags.slice(0, 24).map((t) => (
              <Link
                key={t.name}
                href={`/search?${new URLSearchParams({
                  ...(query ? { q: query } : {}),
                  ...(tag === t.name ? {} : { tag: t.name }),
                }).toString()}`}
                data-testid={`search-tag-filter-${t.name}`}
                className={[
                  'rounded border px-2 py-0.5',
                  tag === t.name ? 'border-accent bg-accent/10 font-semibold' : 'border-line',
                ].join(' ')}
              >
                #{t.name}
              </Link>
            ))}
          </div>
        ) : null}

        {!searched ? (
          // SR-5
          <p data-testid="search-prompt" className="text-sm text-ink-muted">
            Type something above, or pick a tag, to search your journal.
          </p>
        ) : results.length === 0 ? (
          // SR-6
          <p data-testid="search-empty-state" className="text-sm text-ink-muted">
            Nothing matched
            {query.trim() !== '' ? ` “${query.trim()}”` : ''}
            {tag ? ` with the tag #${tag}` : ''}.
          </p>
        ) : (
          <ul data-testid="search-results" aria-live="polite" className="space-y-2">
            <li className="text-xs text-ink-muted">
              {results.length} {results.length === 1 ? 'entry' : 'entries'}
            </li>
            {results.map(({ entry, excerpt, matchedTags }) => (
              <li
                key={entry.id}
                data-testid={`search-result-${entry.id}`}
                className="rounded border border-line bg-surface p-3"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <Link href={`/today?date=${entry.entryDate}`} className="underline">
                    {entry.entryDate}
                  </Link>
                  <MoodBadge mood={entry.moodRating} />
                  {entry.tags.map((t) => (
                    <span
                      key={t}
                      className={matchedTags.includes(t) ? 'font-semibold text-ink' : 'opacity-70'}
                    >
                      #{t}
                    </span>
                  ))}
                </div>
                <p className="mt-1 text-sm">{excerpt}</p>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
