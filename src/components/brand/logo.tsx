import { cn } from '@/lib/utils';

type LogoProps = {
  className?: string;
  title?: string;
};

export function Logo({ className, title = 'NeuroSpark IQ' }: LogoProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      role="img"
      aria-label={title}
      className={cn('size-10', className)}
      fill="none"
    >
      <rect width="48" height="48" rx="14" fill="var(--color-ink)" />
      <path d="M15 31.5 24 10l3.7 9.8L34 17l-9 21.5-3.6-9.7L15 31.5Z" fill="var(--color-amber)" />
      <circle cx="33.5" cy="33.5" r="4.5" fill="var(--color-cyan)" />
      <circle cx="14.5" cy="35.5" r="2.5" fill="var(--color-coral)" />
    </svg>
  );
}
