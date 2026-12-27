import { getCompanyAvatarClass, getCompanyInitials } from '../lib/format';

interface CompanyBadgeProps {
  slug: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}

export function CompanyBadge({ slug, name, size = 'md' }: CompanyBadgeProps) {
  const palette = getCompanyAvatarClass(slug);
  const initials = getCompanyInitials(name);

  const dims =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg text-[11px]'
      : size === 'lg'
        ? 'h-14 w-14 rounded-2xl text-lg'
        : 'h-10 w-10 rounded-xl text-xs';

  return (
    <div
      className={`flex shrink-0 items-center justify-center border bg-gradient-to-br font-bold tracking-tight ${dims} ${palette}`}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}
