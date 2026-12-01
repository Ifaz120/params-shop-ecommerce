'use client';
// Downloads every order / product / customer as a CSV file (opens in Excel or Google Sheets).
// The server sends the file's text; the browser saves it. Search and filters on the page don't apply.
import { useState } from 'react';
import { authFetch } from '@/lib/session';
import { iconButton } from './AdminHeader';
import { DownloadIcon } from './icons';
import Toast, { type Message } from './Toast';

type Export = { filename: string; count: number; csv: string };

const save = ({ filename, csv }: Export) => {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  // A moment later: some browsers read the address only after the click has returned.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

export default function ExportButton({ what }: { what: 'orders' | 'products' | 'customers' }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  const run = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const { data } = await authFetch<Export>(`/exports/${what}`);
      save(data);
      setMessage({ text: `Exported ${data.count} ${data.count === 1 ? 'row' : 'rows'} to ${data.filename}.`, isError: false });
    } catch {
      setMessage({ text: 'The export didn’t work. Please try again.', isError: true });
    }
    setBusy(false);
  };

  return (
    <>
      <button type="button" onClick={run} disabled={busy} className={iconButton}
        aria-label={`Export all ${what} as CSV`} title={`Export all ${what} (CSV)`}>
        {busy ? <span className="loading loading-spinner loading-sm" /> : <DownloadIcon />}
      </button>
      <Toast message={message} onClose={() => setMessage(null)} />
    </>
  );
}
