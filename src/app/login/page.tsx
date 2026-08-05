import { LoginForm } from '@/features/account/components/login-form';

export const metadata = { title: 'Sign in — Daily Planner' };

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <LoginForm />
    </main>
  );
}
