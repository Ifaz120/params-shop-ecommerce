'use client';
// Change the admin's own password. A separate form from the Store Settings (own button, own message).
import { useState } from 'react';
import { ApiError } from '@/lib/api';
import { changePassword } from '@/lib/session';
import { card, field, label, primary } from './formStyles';
import Toast, { type Message } from './Toast';

const MIN = 10;

export default function ChangePassword() {
  const [oldPassword, setOld] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [message, setMessage] = useState<Message>(null);

  const edit = (set: (value: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    set(e.target.value);
    setProblem('');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (newPassword.length < MIN) return setProblem(`The new password needs at least ${MIN} characters.`);
    if (newPassword === oldPassword) return setProblem('The new password must be different from the current one.');
    if (newPassword !== confirm) return setProblem('The two new passwords don’t match.');

    setBusy(true);
    try {
      await changePassword(oldPassword, newPassword);
      setOld('');
      setNew('');
      setConfirm('');
      setMessage({ text: 'Password changed. Other devices were signed out.', isError: false });
    } catch (error) {
      setProblem(
        error instanceof ApiError && error.status > 0 && error.status < 500
          ? error.errorSources[0]?.message || error.message
          : 'Cannot reach the server. Try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const password = (text: string, value: string, set: (v: string) => void, autoComplete: string) => (
    <label className="block min-w-0">
      <span className={label}>{text}</span>
      <input type="password" required value={value} onChange={edit(set)} autoComplete={autoComplete} className={field} />
    </label>
  );

  return (
    <>
      <form onSubmit={submit} className={`${card} mt-4 max-w-3xl space-y-3`}>
        <h2 className="font-display text-lg font-bold tracking-tight">Change password</h2>
        <p className="text-sm text-base-content/70">
          For your admin account. At least {MIN} characters; a few random words work well. Changing it signs you out on other devices.
        </p>
        {password('Current password', oldPassword, setOld, 'current-password')}
        <div className="grid gap-3 sm:grid-cols-2">
          {password('New password', newPassword, setNew, 'new-password')}
          {password('Repeat new password', confirm, setConfirm, 'new-password')}
        </div>
        {problem && <p role="alert" className="text-sm font-medium text-error">{problem}</p>}
        <button type="submit" disabled={busy} className={primary}>
          {busy ? 'Changing…' : 'Change password'}
        </button>
      </form>
      <Toast message={message} onClose={() => setMessage(null)} />
    </>
  );
}
