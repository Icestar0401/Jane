import { redirect } from 'next/navigation';

/** PR-6: the root lands on today. */
export default function RootPage() {
  redirect('/today');
}
