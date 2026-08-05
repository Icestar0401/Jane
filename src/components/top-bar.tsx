import { logOutAction } from '@/app/actions/account-actions';

export function TopBar() {
  return (
    <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-3">
      <span className="text-sm font-semibold">Daily Planner</span>
      <form action={logOutAction}>
        <button
          type="submit"
          data-testid="logout-button"
          className="rounded border border-line px-3 py-1 text-sm hover:bg-surface-muted"
        >
          Log out
        </button>
      </form>
    </header>
  );
}
