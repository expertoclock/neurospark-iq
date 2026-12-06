import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-2xl border px-5 text-center text-base font-semibold transition-[transform,background-color,border-color,box-shadow] duration-150 select-none disabled:pointer-events-none disabled:opacity-50 active:translate-y-px',
  {
    variants: {
      variant: {
        primary:
          'border-transparent bg-violet text-white shadow-[0_10px_0_-2px_var(--color-violet-strong)] hover:bg-violet-strong',
        secondary:
          'border-line bg-surface text-ink shadow-soft hover:border-violet/40 hover:bg-paper',
        ghost: 'border-transparent bg-transparent text-ink hover:bg-ink/5',
      },
      size: {
        sm: 'min-h-11 px-4 text-sm',
        md: 'min-h-14 px-6',
        lg: 'min-h-16 px-8 text-lg',
        xl: 'min-h-[4.5rem] px-9 text-lg',
        icon: 'size-12 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants>;

function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}

export { Button, buttonVariants };
export type { ButtonProps };
