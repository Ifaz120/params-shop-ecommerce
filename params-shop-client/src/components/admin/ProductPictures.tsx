'use client';
// A product's pictures: upload (or paste a link), choose the main one, remove.
// Nothing is saved until the form is: this only edits the draft ("images" = one link per line).
import Image from 'next/image';
import { useState } from 'react';
import { imageLinks, MAX_IMAGES, type DetailsDraft } from '@/lib/adminProducts';
import { field, label, small } from './formStyles';
import UploadButton from './UploadButton';

type Props = {
  images: string;
  onChange: React.Dispatch<React.SetStateAction<DetailsDraft>>;
  onUploading: (uploading: boolean) => void;
};

export default function ProductPictures({ images, onChange, onUploading }: Props) {
  const [link, setLink] = useState('');
  const links = imageLinks(images);
  const room = MAX_IMAGES - links.length;

  const update = (change: (list: string[]) => string[]) =>
    onChange((draft) => ({ ...draft, images: [...new Set(change(imageLinks(draft.images)))].slice(0, MAX_IMAGES).join('\n') }));

  const addLink = () => {
    if (!/^https?:\/\/[^/\s]+\/\S+$/.test(link.trim())) return;
    update((list) => [...list, link.trim()]);
    setLink('');
  };

  return (
    <div role="group" aria-label="Pictures" className="space-y-2">
      <span className={label}>Pictures (optional, up to {MAX_IMAGES})</span>
      {links.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {links.map((src, i) => (
            <li key={src} className="w-24">
              <div className="relative size-24 overflow-hidden rounded-xl bg-base-300">
                <Image src={src} alt={`Picture ${i + 1}`} fill unoptimized className="object-cover" />
                {i === 0 && <span className="badge badge-sm badge-primary absolute top-1 left-1">Main</span>}
              </div>
              <div className="mt-1 flex justify-center gap-1">
                {i > 0 && (
                  <button type="button" className="btn btn-ghost btn-xs" aria-label={`Make picture ${i + 1} the main one`}
                    onClick={() => update((list) => [src, ...list.filter((s) => s !== src)])}>
                    Main
                  </button>
                )}
                <button type="button" className="btn btn-ghost btn-xs text-error" aria-label={`Remove picture ${i + 1}`}
                  onClick={() => update((list) => list.filter((s) => s !== src))}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <UploadButton text="Upload pictures" max={room} onUploading={onUploading}
          onUploaded={(urls) => update((list) => [...list, ...urls])} />
      </div>
      {room > 0 && (
        <div className="flex gap-2">
          <input type="url" value={link} onChange={(e) => setLink(e.target.value)} aria-label="Picture link"
            placeholder="or paste a link: https://…" className={`${field} min-w-0 flex-1`}
            // Enter adds the picture instead of saving the whole form.
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addLink();
              }
            }} />
          <button type="button" onClick={addLink} disabled={!link.trim()} className={small}>
            Add
          </button>
        </div>
      )}
    </div>
  );
}
