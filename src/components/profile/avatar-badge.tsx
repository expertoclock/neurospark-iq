import { AVATARS, type AvatarId } from '@/lib/constants';
import { cn } from '@/lib/utils';

const ACCENT_BG = {
  violet: 'bg-violet',
  cyan: 'bg-cyan',
  coral: 'bg-coral',
  amber: 'bg-amber',
  lime: 'bg-lime',
} as const;

const ACCENT_FG = {
  violet: 'text-white',
  cyan: 'text-ink',
  coral: 'text-white',
  amber: 'text-ink',
  lime: 'text-ink',
} as const;

export function AvatarBadge({
  avatar,
  nickname,
  className,
}: {
  avatar: AvatarId;
  nickname: string;
  className?: string;
}) {
  const candidate = AVATARS.find((entry) => entry.id === avatar) ?? AVATARS[0];

  return (
    <span
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-black',
        ACCENT_BG[candidate.accent],
        ACCENT_FG[candidate.accent],
        className,
      )}
      aria-hidden="true"
    >
      {nickname.slice(0, 1).toUpperCase()}
    </span>
  );
}
