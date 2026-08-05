/**
 * Period types.
 *
 * XR-3: dates are date-only strings (YYYY-MM-DD). A task belongs to a day, not
 * an instant, and mixing the two invites timezone bugs at day boundaries.
 */

export type Horizon = 'day' | 'week' | 'month' | 'year';

export type GoalScope = 'week' | 'month' | 'year';

export interface Period {
  readonly horizon: Horizon;
  /** Inclusive first day, YYYY-MM-DD. */
  readonly start: string;
  /** Inclusive last day, YYYY-MM-DD. */
  readonly end: string;
  /** Display form, e.g. "Week of 3 August 2026". */
  readonly label: string;
}
