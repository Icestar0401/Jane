import type { Metadata } from 'next';
import { registerAllContributors } from '@/shared/portability/register-contributors';
import './globals.css';

// Registers export and erasure contributors once at startup (Q3:A). Their
// consumer arrives in Unit 3; registering now avoids a retrofit pass.
registerAllContributors();

export const metadata: Metadata = {
  title: 'Daily Planner',
  description: 'A private daily planner with goals, journal, and AI reflections',
};

export default function RootLayout({ children }: { readonly children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
