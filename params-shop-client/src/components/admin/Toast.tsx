'use client';
// Admin pages keep saying `<Toast message={...} onClose={...} />`; the answer is now shown by the shared
// notification system (components/ui/Feedback.tsx), so the shop and the admin look and behave the same.
// The message is handed over once and then cleared, so sending the same text again shows it again.
import { useEffect } from 'react';
import { useToast } from '@/components/ui/Feedback';

export type Message = { text: string; isError: boolean } | null;

export default function Toast({ message, onClose }: { message: Message; onClose: () => void }) {
  const toast = useToast();
  useEffect(() => {
    if (!message) return;
    if (message.isError) toast.error(message.text);
    else toast.success(message.text);
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new message matters, not a new onClose function
  }, [message, toast]);
  return null;
}
