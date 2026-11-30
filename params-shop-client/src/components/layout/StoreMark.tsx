// The shop's logo, or its name (cut off with … when too long) when there is no logo.
type Props = { name: string; logo: string | null };

export default function StoreMark({ name, logo }: Props) {
  if (!logo) return <span className="block truncate">{name}</span>;
  return (
    // A plain <img>: the link may point anywhere, which next/image would refuse.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logo} alt={name} className="h-9 w-auto max-w-32 object-contain sm:max-w-44" />
  );
}
