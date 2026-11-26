'use client';
// The log in and create account card. Both are the same form, with one extra field to register.
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { ApiError } from '@/lib/api';
import { authHref, safeNext } from '@/lib/redirect';
import { useAuth } from './AuthProvider';

type Mode = 'login' | 'register';
type FieldName = 'name' | 'email' | 'password';
type Errors = Partial<Record<FieldName, string>>;

const copy = {
  login: { title: 'Welcome back', lead: 'Log in to your Params Shop account.', button: 'Log in', busy: 'Logging in…' },
  register: { title: 'Create your account', lead: 'To save your cart and track your orders.', button: 'Create account', busy: 'Creating account…' },
};

// Quick checks so obvious mistakes don't need a round trip. The server checks everything again.
const validate = (mode: Mode, values: Record<FieldName, string>): Errors => {
  const errors: Errors = {};
  if (mode === 'register' && values.name.length < 2) errors.name = 'Name must be at least 2 characters';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = 'Enter a valid email address';
  if (mode === 'register' && values.password.length < 6) errors.password = 'Password must be at least 6 characters';
  if (mode === 'login' && !values.password) errors.password = 'Enter your password';
  return errors;
};

export default function AuthForm({ mode }: { mode: Mode }) {
  const { status, logIn, register } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));

  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Covers both cases: you just logged in, or you opened this page already logged in.
  // `replace` keeps the form out of the Back button's history.
  useEffect(() => {
    if (status === 'authenticated') router.replace(next);
  }, [status, next, router]);

  // Next.js keeps a page alive (hidden) after you leave it: don't leave a password behind.
  useLayoutEffect(() => {
    const element = form.current;
    return () => {
      element?.reset();
      setErrors({});
      setProblem('');
      setBusy(false);
      setShowPassword(false);
    };
  }, []);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (key: FieldName) => String(data.get(key) ?? '');
    const values = { name: text('name').trim(), email: text('email').trim(), password: text('password') };

    const found = validate(mode, values);
    setErrors(found);
    setProblem('');
    const firstWrong = Object.keys(found)[0];
    if (firstWrong) {
      (event.currentTarget.elements.namedItem(firstWrong) as HTMLInputElement).focus();
      return;
    }

    setBusy(true);
    try {
      if (mode === 'register') await register(values.name, values.email, values.password);
      else await logIn(values.email, values.password);
      // the effect above redirects; the button stays busy until then
    } catch (error) {
      setBusy(false);
      if (!(error instanceof ApiError) || error.status === 0 || error.status >= 500) {
        setProblem('Cannot reach the server. Please try again.');
      } else if (error.status === 400 && error.errorSources.length) {
        // validation messages from the server go under their fields
        setErrors(Object.fromEntries(error.errorSources.map((s) => [s.path, s.message])));
      } else {
        setProblem(error.message); // wrong password, email taken, blocked account
      }
    }
  };

  const clearError = (name: FieldName) => errors[name] && setErrors({ ...errors, [name]: undefined });
  const { title, lead, button, busy: busyLabel } = copy[mode];

  return (
    <div className="mx-auto max-w-md rounded-3xl bg-base-200 px-5 py-7 sm:px-8 sm:py-8">
      <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-1 mb-6 text-base-content/70">{lead}</p>

      {params.get('loggedOut') && !problem && (
        <p role="status" className="mb-4 rounded-2xl bg-base-100 px-4 py-3 text-sm">
          You have been logged out.
        </p>
      )}
      {problem && (
        <p role="alert" className="alert alert-error alert-outline mb-4 rounded-2xl text-sm font-medium">
          {problem}
        </p>
      )}

      {/* method="post": a password must never end up in the address bar, even without JavaScript */}
      <form ref={form} method="post" noValidate onSubmit={onSubmit} className="space-y-4">
        {mode === 'register' && (
          <Field label="Full name" name="name" autoComplete="name" error={errors.name} onChange={() => clearError('name')} />
        )}
        <Field label="Email" name="email" type="email" autoComplete="email" autoCapitalize="none"
          error={errors.email} onChange={() => clearError('email')} />
        <Field label="Password" name="password" type={showPassword ? 'text' : 'password'}
          autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
          hint={mode === 'register' ? 'At least 6 characters.' : undefined}
          error={errors.password} onChange={() => clearError('password')}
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
          {busy ? busyLabel : button}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-base-content/70">
        {mode === 'login' ? 'New here? ' : 'Already have an account? '}
        <Link href={authHref(mode === 'login' ? '/register' : '/login', next)} replace
          className="link link-primary font-semibold">
          {mode === 'login' ? 'Create an account' : 'Log in'}
        </Link>
      </p>
    </div>
  );
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  name: FieldName;
  error?: string;
  hint?: string;
  action?: React.ReactNode; // a button inside the input (Show / Hide)
};

function Field({ label, name, error, hint, action, ...input }: FieldProps) {
  const id = useId(); // unique even while the login page is kept hidden behind the register page
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <div className="relative">
        <input id={id} name={name} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}
          className={`input input-lg w-full rounded-full bg-base-100 text-base ${action ? 'pr-20' : ''} ${
            error ? 'input-error' : 'border-base-300'
          }`}
          {...input} />
        {action}
      </div>
      {hint && <p className="mt-1 px-1 text-sm text-base-content/70">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="mt-1 px-1 text-sm font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}
