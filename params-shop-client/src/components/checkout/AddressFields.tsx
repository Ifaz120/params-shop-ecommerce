// The delivery address inputs. Controlled: the form above holds the values.
import { useId, type InputHTMLAttributes } from 'react';
import type { AddressErrors } from '@/lib/delivery';
import { BD_DISTRICTS } from '@/lib/districts';
import type { DeliveryAddress } from '@/types/order';

type Props = {
  address: DeliveryAddress;
  errors: AddressErrors;
  onChange: (field: keyof DeliveryAddress, value: string) => void;
};

const box = 'w-full rounded-full bg-base-100 text-base';

export default function AddressFields({ address, errors, onChange }: Props) {
  const id = useId();

  const text = (
    field: keyof DeliveryAddress,
    label: string,
    input: InputHTMLAttributes<HTMLInputElement>,
    wide = false,
  ) => (
    <Field id={`${id}${field}`} label={label} error={errors[field]} wide={wide}>
      <input id={`${id}${field}`} name={field} value={address[field] ?? ''}
        onChange={(e) => onChange(field, e.target.value)} aria-invalid={!!errors[field]}
        aria-describedby={errors[field] ? `${id}${field}-error` : undefined}
        className={`input input-lg ${box} ${errors[field] ? 'input-error' : 'border-base-300'}`} {...input} />
    </Field>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
      {text('fullName', 'Full name', { autoComplete: 'name', maxLength: 100 })}
      {text('phone', 'Mobile number', { type: 'tel', autoComplete: 'tel', inputMode: 'tel', placeholder: '01712345678' })}
      <Field id={`${id}district`} label="District" error={errors.district}>
        <select id={`${id}district`} name="district" value={address.district}
          onChange={(e) => onChange('district', e.target.value)} aria-invalid={!!errors.district}
          aria-describedby={errors.district ? `${id}district-error` : undefined}
          className={`select select-lg ${box} ${errors.district ? 'select-error' : 'border-base-300'}`}>
          <option value="">Choose a district</option>
          {BD_DISTRICTS.map((district) => (
            <option key={district}>{district}</option>
          ))}
        </select>
      </Field>
      {text('area', 'Area / thana', { autoComplete: 'address-level2', maxLength: 60 })}
      {text('addressLine', 'House, road, flat', { autoComplete: 'street-address', maxLength: 200 }, true)}
      {text('note', 'Note for the courier (optional)', { maxLength: 200 }, true)}
    </div>
  );
}

type FieldProps = { id: string; label: string; error?: string; wide?: boolean; children: React.ReactNode };

function Field({ id, label, error, wide, children }: FieldProps) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 px-1 text-sm font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}
