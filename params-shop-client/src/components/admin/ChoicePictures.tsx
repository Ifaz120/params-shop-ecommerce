'use client';
// "Which picture shows for Black? For White?" Like ProductPictures, this only edits the draft.
import Image from 'next/image';
import { useState } from 'react';
import { imageLinks, type DetailsDraft } from '@/lib/adminProducts';
import type { ProductOption } from '@/types/product';
import { label } from './formStyles';

type Props = {
  options: ProductOption[];
  draft: DetailsDraft;
  onChange: React.Dispatch<React.SetStateAction<DetailsDraft>>;
};

const select = 'select min-w-0 rounded-full border-base-300 bg-base-100 text-base';

export default function ChoicePictures({ options, draft, onChange }: Props) {
  // Start with the option already linked, else Colour, else the first one.
  const [name, setName] = useState(
    () =>
      draft.optionImages[0]?.option ??
      options.find((o) => /^colou?r$/i.test(o.name))?.name ??
      options[0]?.name,
  );
  const option = options.find((o) => o.name === name) ?? options[0];
  const pictures = imageLinks(draft.images);
  if (!option || !pictures.length) return null;

  const set = (value: string, image: string) =>
    onChange((current) => {
      const others = current.optionImages.filter((l) => l.option !== option.name || l.value !== value);
      return { ...current, optionImages: image ? [...others, { option: option.name, value, image }] : others };
    });

  return (
    <div role="group" aria-label="Pictures for each choice" className="space-y-2">
      <span className={label}>Picture for each choice (optional)</span>
      {options.length > 1 && (
        <label className="flex items-center gap-2 text-sm">
          The picture changes with
          <select value={option.name} onChange={(e) => setName(e.target.value)} className={`${select} select-sm w-auto`}>
            {options.map((o) => (
              <option key={o.name}>{o.name}</option>
            ))}
          </select>
        </label>
      )}
      <ul className="space-y-2">
        {option.values.map((value) => {
          const link = draft.optionImages.find((l) => l.option === option.name && l.value === value);
          const chosen = link && pictures.includes(link.image) ? link.image : '';
          return (
            <li key={value} className="flex items-center gap-3">
              <div className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-base-300">
                {chosen && <Image src={chosen} alt="" fill unoptimized className="object-cover" />}
              </div>
              <label className="block min-w-0 flex-1">
                <span className="block text-sm font-medium break-words">{value}</span>
                <select value={chosen} onChange={(e) => set(value, e.target.value)}
                  aria-label={`Picture for ${option.name} ${value}`} className={`${select} w-full`}>
                  <option value="">Main picture</option>
                  {pictures.map((src, i) => (
                    <option key={src} value={src}>
                      Picture {i + 1}
                    </option>
                  ))}
                </select>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
