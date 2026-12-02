'use client';
// Admins log in with email and password at /admin/login. Customers never see this.
import { useId, useLayoutEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { useToast } from '@/components/ui/Feedback';
import AuthCard from './AuthCard';
import { signInProblem, useAuthPage } from './useAuthPage';

export default function AdminLoginForm() {
  const { status, logIn, loggedOut } = useAuthPage('/admin');
  const form = useRef<HTMLFormElement>(null);
  const toast = useToast();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Next.js keeps a page alive (hidden) after you leave it: don't leave a password behind.
  useLayoutEffect(() => {
    const element = form.current;
    return () => {
      element?.reset();
      setProblem('');
      setBusy(false);
      setShowPassword(false);
    };
  }, []);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get('email')).trim();
    const password = String(data.get('password'));
    if (!email || !password) {
      toast.error('Enter your email and password.');
      return setProblem('Enter your email and password');
    }

    setProblem('');
    setBusy(true);
    try {
      const user = await logIn(email, password); // useAuthPage redirects; the button stays busy until then
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
    } catch (error) {
      setBusy(false);
      setProblem(signInProblem(error));
      toast.error(signInProblem(error));
    }
  };

  return (
    <AuthCard title="Admin login" lead="For shop staff." loggedOut={loggedOut} problem={problem}>
      {/* method="post": a password must never end up in the address bar, even without JavaScript */}
      <form ref={form} method="post" noValidate onSubmit={onSubmit} className="space-y-4">
        <Field label="Email" name="email" type="email" autoComplete="email" autoCapitalize="none" />
        <Field label="Password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password"
          action={
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-pressed={showPassword}
              className="press btn btn-ghost btn-sm absolute top-2 right-2 rounded-full">
              {showPassword ? 'Hide' : 'Show'}
            </button>
          }
        />
        <button type="submit" disabled={busy || status !== 'guest'}
          className="press btn btn-accent btn-lg mt-2 w-full rounded-full text-base">
          {busy && <span className="loading loading-spinner loading-sm" />}
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      </form>
    </AuthCard>
  );
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  name: string;
  action?: React.ReactNode; // a button inside the input (Show / Hide)
};

function Field({ label, name, action, ...input }: FieldProps) {
  const id = useId(); // unique even while another page with a form is kept hidden
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <div className="relative">
        <input id={id} name={name}
          className={`input input-lg w-full rounded-full border-base-300 bg-base-100 text-base ${action ? 'pr-20' : ''}`}
          {...input} />
        {action}
      </div>
    </div>
  );
}
