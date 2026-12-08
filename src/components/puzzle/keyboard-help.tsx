'use client';

import { HelpCircle, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

function ShortcutRow({ keys, children }: { keys: readonly string[]; children: ReactNode }) {
  return (
    <li className="border-line flex items-center justify-between gap-4 border-b py-2.5 last:border-0">
      <span className="text-muted text-sm">{children}</span>
      <span className="flex shrink-0 items-center gap-1">
        {keys.map((key) => (
          <kbd
            key={key}
            className="border-line bg-paper text-ink min-w-7 rounded-md border px-1.5 py-0.5 text-center font-mono text-xs font-bold"
          >
            {key}
          </kbd>
        ))}
      </span>
    </li>
  );
}

export function KeyboardHelp({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const change = useCallback(
    (next: boolean) => {
      setOpen(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (open || event.key !== '?' || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const target = event.target;

      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }

      event.preventDefault();
      change(true);
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [change, open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const dialog = dialogRef.current;
    const trigger = triggerRef.current;

    if (!dialog) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeButton = dialog.querySelector<HTMLButtonElement>('[data-keyboard-help-close]');
    closeButton?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        change(false);
        return;
      }

      if (event.key !== 'Tab') {
        return;
      }

      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );

      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (!first || !last) {
        return;
      }

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      trigger?.focus();
    };
  }, [change, open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => change(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="keyboard-help-dialog"
        aria-label="Keyboard shortcuts"
        className={cn(
          'border-line bg-surface text-muted hover:text-ink inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border',
          open && 'text-ink',
        )}
      >
        <HelpCircle className="size-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          className="bg-ink/40 fixed inset-0 z-50 flex items-end justify-center p-4 backdrop-blur-sm sm:items-center"
          onClick={() => change(false)}
        >
          <div
            ref={dialogRef}
            id="keyboard-help-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="keyboard-help-title"
            aria-describedby="keyboard-help-description"
            className="bg-surface border-line shadow-lift rounded-card max-h-[85dvh] w-full max-w-md overflow-y-auto border p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="keyboard-help-title" className="font-display text-xl font-black">
                  Keyboard shortcuts
                </h2>
                <p id="keyboard-help-description" className="text-muted mt-1 text-sm">
                  These work during the assessment.
                </p>
              </div>
              <button
                type="button"
                data-keyboard-help-close
                onClick={() => change(false)}
                aria-label="Close keyboard shortcuts"
                className="border-line bg-paper text-muted hover:text-ink flex size-11 shrink-0 items-center justify-center rounded-full border"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <ul className="mt-4">
              <ShortcutRow keys={['1', '–', '6']}>Select a choice or speed option</ShortcutRow>
              <ShortcutRow keys={['M', '/', 'N']}>Match / no match in N-back</ShortcutRow>
              <ShortcutRow keys={['?']}>Open this help on a choice item</ShortcutRow>
              <ShortcutRow keys={['Esc']}>Close this help</ShortcutRow>
            </ul>

            <p className="text-muted mt-4 text-xs leading-relaxed">
              Speed and N-back items also show their shortcut hint under the puzzle. Timers and
              memory sequences keep running while a scored item is active.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
