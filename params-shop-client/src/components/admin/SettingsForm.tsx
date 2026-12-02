'use client';
// The Store Settings form: one form, one Save button.
import { useState } from 'react';
import { problemText } from '@/lib/adminProducts';
import { SOCIAL, settingsBody, settingsDraft, type SettingsDraft } from '@/lib/adminSettings';
import { useToast } from '@/components/ui/Feedback';
import { authFetch } from '@/lib/session';
import type { AdminSettings } from '@/types/settings';
import { card, field, label, primary, secondary, small } from './formStyles';
import SaveBar from './SaveBar';
import UploadButton from './UploadButton';

type Props = {
  settings: AdminSettings;
  onEdit: () => void;
  onSaved: (next: AdminSettings) => void;
};

const money = { type: 'number', min: 0, step: 1, inputMode: 'numeric' as const };
const heading = 'font-display text-lg font-bold tracking-tight';
const hint = 'text-sm text-base-content/70';

export default function SettingsForm({ settings, onEdit, onSaved }: Props) {
  const [draft, setDraft] = useState(() => settingsDraft(settings));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const toast = useToast();
  const [problem, setProblem] = useState('');
  const changed = JSON.stringify(draft) !== JSON.stringify(settingsDraft(settings));

  const set = (name: keyof SettingsDraft, value: string) => {
    setDraft((current) => ({ ...current, [name]: value }));
    setProblem('');
    onEdit();
  };

  const input = (name: keyof SettingsDraft, text: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block min-w-0">
      <span className={label}>{text}</span>
      <input {...props} value={draft[name]} onChange={(e) => set(name, e.target.value)} className={field} />
    </label>
  );

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setProblem('');
    try {
      const { data } = await authFetch<AdminSettings>('/settings', { method: 'PATCH', body: settingsBody(draft) });
      onSaved(data);
    } catch (error) {
      setProblem(problemText(error));
      toast.error(problemText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-4">
      <section className={`${card} space-y-3`}>
        <h2 className={heading}>Delivery fees</h2>
        <p className={hint}>Used at checkout for new orders. Orders already placed keep their fee.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {input('insideDhakaFee', 'Inside Dhaka ৳', { ...money, required: true })}
          {input('outsideDhakaFee', 'Outside Dhaka ৳', { ...money, required: true })}
          {input('freeShippingThreshold', 'Free delivery from ৳', { ...money, placeholder: 'never free' })}
        </div>
        <p className={hint}>Orders whose items cost at least this much ship free. Leave it empty to always charge.</p>
      </section>

      <section className={`${card} space-y-3`}>
        <h2 className={heading}>Orders and stock</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {input('orderNumberPrefix', 'Order number prefix', {
            required: true, maxLength: 6, pattern: '\\s*[A-Za-z0-9]{1,6}\\s*', title: '1 to 6 letters or digits',
          })}
          {input('lowStockThreshold', 'Low stock at or below', { ...money, required: true })}
        </div>
        <p className={hint}>The prefix is for new orders only. The stock number decides what the overview lists as low.</p>
      </section>

      <section className={`${card} space-y-3`}>
        <h2 className={heading}>Shop details</h2>
        <p className={hint}>Shown in the header, footer and browser tab. Changes can take about a minute to appear.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {input('storeName', 'Shop name', { required: true, minLength: 2, maxLength: 60 })}
          {input('phone', 'Phone', { type: 'tel' })}
          {input('email', 'Email', { type: 'email' })}
          {input('address', 'Address', { maxLength: 200 })}
          {SOCIAL.map(({ key, name }) => (
            <div key={key}>{input(key, `${name} link`, { type: 'url', placeholder: 'https://…' })}</div>
          ))}
        </div>
        <div className="space-y-2">
          <span className={label}>Logo</span>
          {draft.logo && (
            // A plain <img>: the link may point anywhere, which next/image would refuse.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={draft.logo} alt="Current logo" className="h-20 max-w-full rounded-2xl bg-base-100 object-contain p-2" />
          )}
          <div className="flex flex-wrap items-center gap-2">
            <UploadButton text={draft.logo ? 'Replace logo' : 'Upload logo'} onUploaded={([url]) => set('logo', url)}
              onUploading={setUploading} />
            {draft.logo && (
              <button type="button" onClick={() => set('logo', '')} className={small}>Remove</button>
            )}
          </div>
          <input type="url" value={draft.logo} onChange={(e) => set('logo', e.target.value)} aria-label="Logo link"
            placeholder="or paste a link: https://…" className={field} />
        </div>
      </section>

      {problem && (
        <p role="alert" className="text-sm font-medium break-words text-error">{problem}</p>
      )}
      {/* Appears with the first change. */}
      {(changed || uploading) && (
        <SaveBar>
          <button type="button" disabled={busy} onClick={() => { setDraft(settingsDraft(settings)); setProblem(''); }}
            className={secondary}>
            Undo changes
          </button>
          <button type="submit" disabled={!changed || busy || uploading} className={`${primary} flex-1`}>
            {busy && <span className="loading loading-spinner loading-sm" />}
            Save settings
          </button>
        </SaveBar>
      )}
    </form>
  );
}
