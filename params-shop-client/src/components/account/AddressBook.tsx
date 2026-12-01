'use client';
// Saved delivery addresses: add, edit, make default, delete. The default one is filled in at checkout.
// Every request answers with the whole updated list, which replaces ours (no guessing on this side).
import { useState } from 'react';
import { ApiError } from '@/lib/api';
import { emptyAddress, fromSaved } from '@/lib/delivery';
import { authFetch } from '@/lib/session';
import type { DeliveryAddress, SavedAddress } from '@/types/order';
import AddressForm from './AddressForm';

const MAX_ADDRESSES = 10; // same limit as the server

type Props = { addresses: SavedAddress[]; onChange: (addresses: SavedAddress[]) => void };

const small = 'press btn btn-sm tap rounded-full';

export default function AddressBook({ addresses, onChange }: Props) {
  const [open, setOpen] = useState<'new' | string | null>(null); // 'new', an address id being edited, or none
  const [confirming, setConfirming] = useState<string | null>(null); // id waiting for "Delete?"
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState('');

  const request = (path: string, method: string, body?: object) =>
    authFetch<SavedAddress[]>(path, { method, body }).then(({ data }) => onChange(data));

  const add = async (address: DeliveryAddress, makeDefault: boolean) => {
    await request('/users/me/addresses', 'POST', { ...address, ...(makeDefault && { isDefault: true }) });
    setOpen(null);
  };

  const save = (id: string) => async (address: DeliveryAddress, makeDefault: boolean) => {
    await request(`/users/me/addresses/${id}`, 'PATCH', { ...address, ...(makeDefault && { isDefault: true }) });
    setOpen(null);
  };

  // Quick actions on a card (make default, delete): one at a time, problems shown above the list.
  const act = async (id: string, path: string, method: string, body?: object) => {
    setBusy(id);
    setProblem('');
    try {
      await request(path, method, body);
      setConfirming(null);
    } catch (error) {
      setProblem(error instanceof ApiError && error.status > 0 && error.status < 500
        ? error.message
        : 'Something went wrong. Check your connection and try again.');
    } finally {
      setBusy(null);
    }
  };

  const full = addresses.length >= MAX_ADDRESSES;

  return (
    <section className="rounded-3xl bg-base-200 p-5 break-words sm:p-6" aria-labelledby="addresses-title">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="addresses-title" className="font-display text-xl font-bold">Saved addresses</h2>
        {open !== 'new' && (
          <button type="button" disabled={full} onClick={() => { setOpen('new'); setConfirming(null); }}
            className="press btn btn-sm btn-primary tap rounded-full">
            Add an address
          </button>
        )}
      </div>
      {full && open !== 'new' && (
        <p className="mb-4 text-sm text-base-content/70">You can save up to {MAX_ADDRESSES} addresses. Delete one to add another.</p>
      )}
      {problem && <p role="alert" className="mb-4 rounded-2xl border border-error px-4 py-3 text-sm font-medium text-error">{problem}</p>}

      {open === 'new' && (
        <div className="mb-4">
          <AddressForm title="New address" initial={emptyAddress} offerDefault={addresses.length > 0}
            submitLabel="Save address" onSubmit={add} onCancel={() => setOpen(null)} />
        </div>
      )}

      {addresses.length === 0 && open !== 'new' ? (
        <p className="rounded-2xl bg-base-100/60 px-4 py-8 text-center text-base-content/70">
          No saved addresses yet. Addresses you save at checkout show up here too.
        </p>
      ) : (
        <ul className="space-y-3">
          {addresses.map((a) =>
            open === a._id ? (
              <li key={a._id}>
                <AddressForm title="Edit address" initial={fromSaved(a)} offerDefault={!a.isDefault}
                  submitLabel="Save changes" onSubmit={save(a._id)} onCancel={() => setOpen(null)} />
              </li>
            ) : (
              <li key={a._id} className="rounded-3xl bg-base-100/60 p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="min-w-0 font-semibold">{a.fullName}</p>
                  {a.isDefault && <span className="badge badge-sm badge-primary">Default</span>}
                </div>
                <p className="mt-1 text-sm tabular-nums">{a.phone}</p>
                <p className="mt-1 text-sm text-base-content/80">
                  {a.addressLine}, {a.area}, {a.district}
                </p>
                {a.note && <p className="mt-1 text-sm text-base-content/70">Note: {a.note}</p>}

                {confirming === a._id ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Confirm delete">
                    <span className="text-sm font-medium">Delete this address?</span>
                    <button type="button" disabled={busy === a._id}
                      onClick={() => act(a._id, `/users/me/addresses/${a._id}`, 'DELETE')}
                      className={`${small} btn-error`}>
                      {busy === a._id && <span className="loading loading-spinner loading-xs" />}
                      Delete
                    </button>
                    <button type="button" disabled={busy === a._id} onClick={() => setConfirming(null)} className={`${small} btn-ghost`}>
                      Keep
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" disabled={!!busy} onClick={() => { setOpen(a._id); setConfirming(null); setProblem(''); }}
                      className={`${small} border-base-300 bg-base-200`}>
                      Edit
                    </button>
                    {!a.isDefault && (
                      <button type="button" disabled={!!busy}
                        onClick={() => act(a._id, `/users/me/addresses/${a._id}`, 'PATCH', { isDefault: true })}
                        className={`${small} border-base-300 bg-base-200`}>
                        {busy === a._id && <span className="loading loading-spinner loading-xs" />}
                        Make default
                      </button>
                    )}
                    <button type="button" disabled={!!busy} onClick={() => { setConfirming(a._id); setProblem(''); }}
                      className={`${small} btn-ghost text-error`}>
                      Delete
                    </button>
                  </div>
                )}
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}
