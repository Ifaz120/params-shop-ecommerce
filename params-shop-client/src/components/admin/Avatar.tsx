// A person's first letter in a circle (we don't keep their photos here).
export default function Avatar({ name, large }: { name: string; large?: boolean }) {
  return (
    <span aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-primary/12 font-display font-bold text-primary uppercase ${large ? 'size-14 text-xl' : 'size-11 text-lg'}`}>
      {[...name.trim()][0] ?? '?'}
    </span>
  );
}
