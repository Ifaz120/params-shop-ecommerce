// The search pill on the admin lists. Enter (or the keyboard's search key) submits.
import { SearchIcon } from './icons';

type Props = { value: string; label: string; maxLength?: number; onSearch: (text: string) => void };

export default function SearchBar({ value, label, maxLength = 100, onSearch }: Props) {
  return (
    // key: when the URL changes (Back, "Clear"), the box shows what is really being searched.
    <form key={value} role="search"
      className="surface mb-3 flex h-12 items-center gap-2 !rounded-full pr-1 pl-4 focus-within:outline-2 focus-within:outline-primary"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(String(new FormData(event.currentTarget).get('search') ?? '').trim());
      }}>
      <SearchIcon className="size-5 text-base-content/50" />
      <input name="search" type="search" enterKeyHint="search" defaultValue={value} maxLength={maxLength} aria-label={label} placeholder={label}
        className="h-full min-w-0 flex-1 bg-transparent text-base outline-none" />
      <button type="submit" className="press btn btn-sm btn-primary h-10 rounded-full">
        Search
      </button>
    </form>
  );
}
