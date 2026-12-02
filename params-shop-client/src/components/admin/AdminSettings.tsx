'use client';
// /admin/settings: loads the Store Settings, then shows the form.
import { useLayoutEffect, useState } from 'react';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import type { AdminSettings as Settings } from '@/types/settings';
import AdminHeader from './AdminHeader';
import ChangePassword from './ChangePassword';
import { primary } from './formStyles';
import SettingsForm from './SettingsForm';
import Toast from './Toast';

export default function AdminSettings() {
  const { value, reload, replace } = useMyData<Settings>('/settings/admin');
  const [saved, setSaved] = useState(false);
  useLayoutEffect(() => () => setSaved(false), []);

  if (value === null) return <div className="skeleton h-96 rounded-3xl" role="status" aria-label="Loading settings" />;
  if (value === 'missing' || value === 'failed') {
    return (
      <StatusMessage title="We couldn’t load the settings" text="Check your connection and try again.">
        <button type="button" onClick={reload} className={primary}>Try again</button>
      </StatusMessage>
    );
  }

  return (
    <>
      <AdminHeader title="Settings" subtitle="Delivery, orders and your shop’s details" />
      {/* The key restarts the form from the newest copy after a save. */}
      <SettingsForm key={value.data.updatedAt} settings={value.data}
        onEdit={() => setSaved(false)}
        onSaved={(next) => {
          replace(next);
          setSaved(true);
        }} />
      <ChangePassword />
      <Toast message={saved ? { text: 'Settings saved.', isError: false } : null} onClose={() => setSaved(false)} />
    </>
  );
}
