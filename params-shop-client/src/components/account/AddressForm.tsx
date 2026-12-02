'use client';
// Add or edit one saved address. Reuses the checkout's AddressFields and the same checks.
// The parent does the request; a field error from the server is shown under that field.
import { useState, type FormEvent } from 'react';
import AddressFields from '@/components/checkout/AddressFields';
import { useToast } from '@/components/ui/Feedback';
import { ApiError } from '@/lib/api';
import { checkAddress, cleanAddress, type AddressErrors } from '@/lib/delivery';
import type { DeliveryAddress } from '@/types/order';

type Props = {
  title: string;
  initial: DeliveryAddress;
  offerDefault: boolean; // show "Use as my default address"
  submitLabel: string;
  onSubmit: (address: DeliveryAddress, makeDefault: boolean) => Promise<void>;
  onCancel: () => void;
};

export default function AddressForm({ title, initial, offerDefault, submitLabel, onSubmit, onCancel }: Props) {
  const toast = useToast();
  const [address, setAddress] = useState(initial);
  const [makeDefault, setMakeDefault] = useState(false);
  const [errors, setErrors] = useState<AddressErrors>({});
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');

  const edit = (field: keyof DeliveryAddress, value: string) => {
    setAddress({ ...address, [field]: value });
    if (errors[field]) setErrors({ ...errors, [field]: undefined });
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const clean = cleanAddress(address);
    const found = checkAddress(clean);
    setErrors(found);
    setProblem('');
    const firstWrong = Object.keys(found)[0];
    if (firstWrong) {
      toast.error('Please check the highlighted fields.');
      (form.elements.namedItem(firstWrong) as HTMLElement).focus();
      return;
    }

    setSaving(true);
    try {
      await onSubmit(clean, makeDefault); // on success the parent closes this form
    } catch (error) {
      setSaving(false);
      if (error instanceof ApiError && error.status === 400 && error.errorSources.length) {
        setErrors(Object.fromEntries(error.errorSources.map((s) => [String(s.path), s.message])));
        toast.error('Please check the highlighted fields.');
      } else {
        const text = error instanceof ApiError && error.status > 0 && error.status < 500
          ? error.message // e.g. "You can save up to 10 addresses"
          : 'Could not save. Check your connection and try again.';
        setProblem(text);
        toast.error(text);
      }
    }
  };

  return (
    <form noValidate onSubmit={submit} className="rounded-3xl border border-base-300 bg-base-100/60 p-4 sm:p-5">
      <h3 className="mb-4 font-bold">{title}</h3>
      <AddressFields address={address} errors={errors} onChange={edit} />
      {offerDefault && (
        <label className="tap mt-4 flex cursor-pointer items-center gap-3">
          <input type="checkbox" checked={makeDefault} onChange={(e) => setMakeDefault(e.target.checked)}
            className="checkbox checkbox-primary checkbox-sm" />
          Use as my default address
        </label>
      )}
      {problem && <p className="mt-4 rounded-2xl border border-error px-4 py-3 text-sm font-medium text-error">{problem}</p>}
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="submit" disabled={saving} className="press btn btn-primary rounded-full">
          {saving && <span className="loading loading-spinner loading-sm" />}
          {saving ? 'Saving…' : submitLabel}
        </button>
        <button type="button" onClick={onCancel} disabled={saving} className="press btn btn-ghost rounded-full">
          Cancel
        </button>
      </div>
    </form>
  );
}
