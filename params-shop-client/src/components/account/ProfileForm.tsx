'use client';
// Name + mobile number. The email is the sign-in email (Google's, for customers), so it is shown, not edited.
// The phone saved here fills the checkout form for a first address.
import { useId, useState, type FormEvent } from 'react';
import { useToast } from '@/components/ui/Feedback';
import { useAuth } from '@/components/auth/AuthProvider';
import { ApiError } from '@/lib/api';
import { normalisePhone } from '@/lib/delivery';
import { authFetch } from '@/lib/session';
import type { Profile } from '@/types/user';

type Errors = { name?: string; phone?: string };

const check = (name: string, phone: string): Errors => {
  const errors: Errors = {};
  if (name.length < 2) errors.name = 'Name is required';
  if (phone && !/^01[3-9]\d{8}$/.test(phone)) errors.phone = 'Enter a valid Bangladeshi mobile number, e.g. 01712345678';
  return errors;
};

export default function ProfileForm({ profile, onSaved }: { profile: Profile; onSaved: (profile: Profile) => void }) {
  const id = useId();
  const { updateUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [problem, setProblem] = useState('');

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const body = { name: name.trim(), phone: normalisePhone(phone.trim()) };
    const found = check(body.name, body.phone);
    setErrors(found);
    setProblem('');
    const firstWrong = Object.keys(found)[0];
    if (firstWrong) {
      toast.error('Please check the highlighted fields.');
      (form.elements.namedItem(firstWrong) as HTMLElement).focus();
      return;
    }

    setState('saving');
    try {
      const { data } = await authFetch<Profile>('/users/me', { method: 'PATCH', body });
      setName(data.name);
      setPhone(data.phone ?? '');
      onSaved(data);
      updateUser(data);
      setState('saved');
      toast.success('Your details were saved.');
    } catch (error) {
      setState('idle');
      if (error instanceof ApiError && error.status === 400 && error.errorSources.length) {
        setErrors(Object.fromEntries(error.errorSources.map((s) => [String(s.path), s.message])));
        toast.error('Please check the highlighted fields.');
      } else {
        const text = error instanceof ApiError && error.status > 0 && error.status < 500
          ? error.message
          : 'Could not save. Check your connection and try again.';
        setProblem(text);
        toast.error(text);
      }
    }
  };

  // Typing again hides the "Saved" note.
  const change = (set: (v: string) => void, field: keyof Errors) => (value: string) => {
    set(value);
    if (state === 'saved') setState('idle');
    if (errors[field]) setErrors({ ...errors, [field]: undefined });
  };

  const input = (field: keyof Errors) =>
    `input input-lg w-full rounded-full bg-base-100 text-base ${errors[field] ? 'input-error' : 'border-base-300'}`;

  return (
    <form noValidate onSubmit={save} className="space-y-4 rounded-3xl bg-base-200 p-5 break-words sm:p-6">
      <h2 className="font-display text-xl font-bold">Your details</h2>
      <div>
        <label htmlFor={`${id}name`} className="mb-1.5 block text-sm font-semibold">Name</label>
        <input id={`${id}name`} name="name" value={name} maxLength={100} autoComplete="name"
          onChange={(e) => change(setName, 'name')(e.target.value)} aria-invalid={!!errors.name}
          aria-describedby={errors.name ? `${id}name-error` : undefined} className={input('name')} />
        {errors.name && <p id={`${id}name-error`} className="mt-1 px-1 text-sm font-medium text-error">{errors.name}</p>}
      </div>
      <div>
        <label htmlFor={`${id}phone`} className="mb-1.5 block text-sm font-semibold">Mobile number (optional)</label>
        <input id={`${id}phone`} name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="01712345678"
          value={phone} onChange={(e) => change(setPhone, 'phone')(e.target.value)} aria-invalid={!!errors.phone}
          aria-describedby={errors.phone ? `${id}phone-error` : undefined} className={input('phone')} />
        {errors.phone && <p id={`${id}phone-error`} className="mt-1 px-1 text-sm font-medium text-error">{errors.phone}</p>}
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold">Email</p>
        {/* <wbr>: a long address wraps after the @ first, and only mid-word if it still doesn't fit */}
        <p className="px-1 [overflow-wrap:anywhere]">
          {profile.email.split('@')[0]}
          <wbr />@{profile.email.split('@').slice(1).join('@')}
        </p>
        <p className="mt-0.5 px-1 text-sm text-base-content/70">
          {profile.role === 'customer' ? 'From your Google account.' : 'Your sign-in email.'} It can’t be changed here.
        </p>
      </div>
      {problem && <p className="rounded-2xl border border-error px-4 py-3 text-sm font-medium text-error">{problem}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={state === 'saving'} className="press btn btn-primary rounded-full">
          {state === 'saving' && <span className="loading loading-spinner loading-sm" />}
          {state === 'saving' ? 'Saving…' : 'Save details'}
        </button>
        <p role="status" className="text-sm font-medium text-success">{state === 'saved' && 'Saved'}</p>
      </div>
    </form>
  );
}
