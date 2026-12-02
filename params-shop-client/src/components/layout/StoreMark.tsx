// The shop's logo, or its name (cut off with … when too long) when there is no logo.
// While the shop still has the built-in name ("Params Shop") and no uploaded logo, the bundled brand logo is
// shown instead (light and dark versions in public/brand/). Uploading a logo or renaming the shop on
// /admin/settings replaces it, because the bundled logo has the name drawn into it.
import { siteConfig } from '@/config/site';

type Props = { name: string; logo: string | null };

export const hasBrandLogo = ({ name, logo }: Props) => Boolean(logo) || name === siteConfig.name;

const size = 'h-9 w-auto max-w-32 object-contain sm:max-w-44';

export default function StoreMark({ name, logo }: Props) {
  /* Plain <img>s: an uploaded link may point anywhere (next/image would refuse), and the bundled ones are SVG. */
  /* eslint-disable @next/next/no-img-element */
  if (logo) return <img src={logo} alt={name} className={size} />;

  if (name === siteConfig.name) {
    return (
      <>
        <img src="/brand/logo-light.svg" alt={name} className={`${size} dark:hidden`} />
        <img src="/brand/logo-dark.svg" alt={name} className={`${size} hidden dark:block`} />
      </>
    );
  }
  /* eslint-enable @next/next/no-img-element */

  return <span className="block truncate">{name}</span>;
}
