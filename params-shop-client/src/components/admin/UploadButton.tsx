'use client';
// "Upload" button: picks pictures from the device and sends them through our server to Cloudinary,
// one at a time. Hands back the web addresses of the ones that made it.
import { useState } from 'react';
import { problemText } from '@/lib/adminProducts';
import { useToast } from '@/components/ui/Feedback';
import { authFetch } from '@/lib/session';
import { small } from './formStyles';

const MAX_BYTES = 8 * 1024 * 1024; // same as the server's upload.constant.js
const TYPES = 'image/jpeg,image/png,image/webp';

type Props = {
  text: string;
  max?: number; // how many may be chosen (1 = single choice)
  onUploaded: (urls: string[]) => void;
  onUploading: (uploading: boolean) => void;
};

export default function UploadButton({ text, max = 1, onUploaded, onUploading }: Props) {
  const toast = useToast();
  const [progress, setProgress] = useState('');
  const [problem, setProblem] = useState('');

  const upload = async (files: File[]) => {
    const chosen = files.slice(0, max);
    const urls: string[] = [];
    const failed = files.length > max ? [`Only ${max} more can be added.`] : [];
    onUploading(true);
    setProblem('');
    for (const [i, file] of chosen.entries()) {
      setProgress(chosen.length > 1 ? `Uploading ${i + 1} of ${chosen.length}…` : 'Uploading…');
      if (file.size > MAX_BYTES) {
        failed.push(`${file.name} is larger than 8 MB.`);
        continue;
      }
      const body = new FormData();
      body.append('image', file);
      try {
        urls.push((await authFetch<{ url: string }>('/uploads/images', { method: 'POST', body })).data.url);
      } catch (error) {
        failed.push(`${file.name}: ${problemText(error)}`);
      }
    }
    if (urls.length) {
      onUploaded(urls);
      toast.success(urls.length === 1 ? 'Picture uploaded.' : `${urls.length} pictures uploaded.`);
    }
    if (failed.length) toast.error(failed.join(' '));
    setProblem(failed.join(' '));
    setProgress('');
    onUploading(false);
  };

  return (
    <>
      {/* A <label> around a hidden file input: looks like our buttons, still works with the keyboard. */}
      <label className={`${small} focus-within:outline-2 ${progress || max < 1 ? 'btn-disabled' : ''}`}>
        {progress ? (
          <>
            <span className="loading loading-spinner loading-sm" />
            {progress}
          </>
        ) : (
          text
        )}
        <input type="file" accept={TYPES} multiple={max > 1} disabled={Boolean(progress) || max < 1} className="sr-only"
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = ''; // so the same file can be chosen again
            if (files.length) upload(files);
          }} />
      </label>
      {problem && (
        <p role="alert" className="w-full text-sm font-medium break-words text-error">
          {problem}
        </p>
      )}
    </>
  );
}
