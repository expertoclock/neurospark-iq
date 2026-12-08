'use client';

import { ArrowLeft, ArrowRight, Check, Loader2, Sparkles } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { AGE_GROUPS, AVATARS, TEST_MODES, type AgeGroup, type TestModeId } from '@/lib/constants';
import type { ProfileDto } from '@/lib/assessment/dto';
import {
  ApiClientError,
  createAttempt,
  createProfile,
  getProfile,
  updateProfilePreferences,
} from '@/lib/client/api';
import { AGE_GROUP_STORAGE_KEY } from '@/lib/client/use-kids-theme';
import { cn } from '@/lib/utils';

import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';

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

const AGE_COPY: Record<AgeGroup, { label: string; detail: string }> = {
  kids: { label: 'Kid', detail: '6–12' },
  teens: { label: 'Teen', detail: '13–17' },
  adults: { label: 'Adult', detail: '18–59' },
  seniors: { label: 'Senior', detail: '60+' },
};

function errorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    if (error.status === 429) {
      return 'That was a lot of starts. Wait a moment and try again.';
    }

    return error.message;
  }

  return 'We could not start the assessment. Check the connection and try again.';
}

function Toggle({
  checked,
  onChange,
  label,
  detail,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  detail: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'border-line bg-surface hover:border-violet/40 flex w-full items-center justify-between gap-4 rounded-2xl border px-4 py-3 text-left transition-colors disabled:opacity-50',
        checked && 'border-violet/50 bg-violet/5',
      )}
    >
      <span>
        <span className="block text-sm font-bold">{label}</span>
        <span className="text-muted mt-0.5 block text-xs leading-relaxed">{detail}</span>
      </span>
      <span
        className={cn(
          'relative h-7 w-12 shrink-0 rounded-full border transition-colors',
          checked ? 'border-violet bg-violet' : 'border-line bg-paper',
        )}
        aria-hidden="true"
      >
        <span
          className={cn(
            'bg-surface absolute top-0.5 left-0.5 size-5 rounded-full shadow-sm transition-transform',
            checked && 'translate-x-5',
          )}
        />
      </span>
    </button>
  );
}

export function OnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [profile, setProfile] = useState<ProfileDto | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [avatar, setAvatar] = useState<ProfileDto['avatar']>('nova');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('adults');
  const [mode, setMode] = useState<TestModeId>('quick');
  const [calmMode, setCalmMode] = useState(false);
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingPreference, setSavingPreference] = useState(false);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getProfile()
      .then((existing) => {
        if (cancelled || !existing) {
          return;
        }

        setProfile(existing);
        setAvatar(existing.avatar);
        setAgeGroup(existing.ageGroup);
        setLeaderboardOptIn(existing.leaderboardOptIn);
        setCalmMode(existing.ageGroup === 'kids');
        setStep(2);
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(errorMessage(caught));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingProfile(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const begin = async () => {
    if (starting || savingPreference) {
      return;
    }
    setStarting(true);
    setError(null);

    try {
      let activeProfile = profile;

      if (!activeProfile) {
        activeProfile = await createProfile({
          avatar,
          ageGroup,
          leaderboardOptIn: ageGroup === 'kids' ? false : leaderboardOptIn,
        });
        setProfile(activeProfile);
      }

      window.localStorage.setItem(AGE_GROUP_STORAGE_KEY, activeProfile.ageGroup);
      const attempt = await createAttempt({ mode, calmMode });
      router.push(`/play/${attempt.attempt.id}` as Route);
    } catch (caught) {
      setError(errorMessage(caught));
      setStarting(false);
    }
  };

  const changeLeaderboard = async (next: boolean) => {
    if (next === leaderboardOptIn) {
      return;
    }

    setLeaderboardOptIn(next);

    if (!profile) {
      return;
    }

    setSavingPreference(true);
    setError(null);

    try {
      const updated = await updateProfilePreferences({ leaderboardOptIn: next });
      setProfile(updated);
    } catch (caught) {
      setError(errorMessage(caught));
      setLeaderboardOptIn(profile.leaderboardOptIn);
    } finally {
      setSavingPreference(false);
    }
  };

  if (loadingProfile) {
    return (
      <main className="bg-paper text-ink flex min-h-dvh flex-col items-center justify-center gap-5 px-6">
        <Logo className="size-14" />
        <Loader2 className="text-violet size-6 animate-spin" aria-hidden="true" />
        <p className="text-muted text-sm font-semibold" aria-live="polite">
          Getting your space ready…
        </p>
      </main>
    );
  }

  return (
    <main className="bg-paper text-ink min-h-dvh">
      <header className="safe-top mx-auto flex w-full max-w-3xl items-center justify-between px-4 pb-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="NeuroSpark IQ home">
          <Logo className="size-10" />
          <span className="font-display text-lg font-black tracking-tight">NeuroSpark</span>
        </Link>
        <div role="group" className="flex items-center gap-1.5" aria-label={`Step ${step} of 2`}>
          <span
            className={cn('h-1.5 rounded-full', step === 1 ? 'bg-violet w-7' : 'bg-line w-3')}
          />
          <span
            className={cn('h-1.5 rounded-full', step === 2 ? 'bg-violet w-7' : 'bg-line w-3')}
          />
        </div>
      </header>

      <div className="mx-auto w-full max-w-3xl px-4 pb-10 sm:px-6">
        {step === 1 ? (
          <section aria-labelledby="who-title">
            <p className="text-violet text-xs font-black tracking-[0.16em] uppercase">Two taps</p>
            <h1
              id="who-title"
              className="font-display mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl"
            >
              Pick a shape. Pick a stage.
            </h1>
            <p className="text-muted mt-3 max-w-md text-sm leading-relaxed">
              No account, no email. Your profile lives in this browser.
            </p>

            <h2 className="mt-8 text-xs font-black tracking-[0.14em] uppercase">Avatar</h2>
            <div className="mt-3 grid grid-cols-4 gap-2 sm:gap-3">
              {AVATARS.map((candidate) => {
                const selected = avatar === candidate.id;

                return (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() => setAvatar(candidate.id)}
                    aria-pressed={selected}
                    aria-label={`Avatar ${candidate.label}`}
                    className={cn(
                      'border-line bg-surface flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl border-2 p-1.5 transition-[transform,border-color,box-shadow] hover:-translate-y-0.5',
                      selected && 'border-violet shadow-lift -translate-y-0.5',
                    )}
                  >
                    <span
                      className={cn(
                        'avatar-initial flex size-9 items-center justify-center rounded-full text-sm font-black sm:size-11',
                        ACCENT_BG[candidate.accent],
                        ACCENT_FG[candidate.accent],
                      )}
                      data-initial={candidate.label.slice(0, 1)}
                      aria-hidden="true"
                    />
                    <span className="text-[0.6rem] font-bold tracking-wide sm:text-xs">
                      {candidate.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <h2 className="mt-7 text-xs font-black tracking-[0.14em] uppercase">Age group</h2>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {AGE_GROUPS.map((group) => {
                const selected = ageGroup === group;

                return (
                  <button
                    key={group}
                    type="button"
                    onClick={() => {
                      setAgeGroup(group);

                      if (group === 'kids') {
                        setLeaderboardOptIn(false);
                        setCalmMode(true);
                      }
                    }}
                    aria-pressed={selected}
                    className={cn(
                      'border-line bg-surface rounded-2xl border-2 px-3 py-3 text-left transition-colors',
                      selected ? 'border-violet bg-violet/5' : 'hover:border-violet/40',
                    )}
                  >
                    <span className="block text-sm font-black">{AGE_COPY[group].label}</span>
                    <span className="text-muted block text-xs">{AGE_COPY[group].detail}</span>
                  </button>
                );
              })}
            </div>

            <Button size="xl" className="mt-8 w-full" onClick={() => setStep(2)}>
              Continue
              <ArrowRight className="size-5" aria-hidden="true" />
            </Button>
          </section>
        ) : (
          <section aria-labelledby="mode-title">
            <button
              type="button"
              onClick={() => setStep(1)}
              disabled={Boolean(profile)}
              className="text-muted hover:text-ink mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-bold disabled:invisible"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back
            </button>

            {profile && (
              <div className="border-line bg-surface mb-5 inline-flex items-center gap-3 rounded-2xl border px-3 py-2">
                <span
                  className={cn(
                    'flex size-9 items-center justify-center rounded-full text-sm font-black',
                    ACCENT_BG[
                      AVATARS.find((candidate) => candidate.id === profile.avatar)?.accent ??
                        'violet'
                    ],
                    ACCENT_FG[
                      AVATARS.find((candidate) => candidate.id === profile.avatar)?.accent ??
                        'violet'
                    ],
                  )}
                  aria-hidden="true"
                >
                  {profile.nickname.slice(0, 1)}
                </span>
                <span>
                  <span className="block text-xs font-bold">Welcome back</span>
                  <span className="text-muted block text-xs">{profile.nickname}</span>
                </span>
              </div>
            )}

            <p className="text-cyan text-xs font-black tracking-[0.16em] uppercase">
              Choose a pace
            </p>
            <h1
              id="mode-title"
              className="font-display mt-2 text-4xl font-black tracking-tight text-balance sm:text-5xl"
            >
              How deep do you want to go?
            </h1>

            <div className="mt-6 grid gap-2.5">
              {TEST_MODES.map((candidate) => {
                const selected = mode === candidate.id;

                return (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() => setMode(candidate.id)}
                    aria-pressed={selected}
                    className={cn(
                      'border-line bg-surface flex items-center justify-between gap-4 rounded-2xl border-2 px-4 py-3 text-left transition-colors sm:px-5',
                      selected ? 'border-violet bg-violet/5' : 'hover:border-violet/40',
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className={cn(
                          'border-line flex size-8 shrink-0 items-center justify-center rounded-full border',
                          selected && 'border-violet bg-violet text-white',
                        )}
                        aria-hidden="true"
                      >
                        {selected ? <Check className="size-4" /> : candidate.items}
                      </span>
                      <span>
                        <span className="font-display block text-lg font-black">
                          {candidate.label}
                        </span>
                        <span className="text-muted block text-xs">{candidate.description}</span>
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="font-display block text-2xl font-black">
                        {candidate.minutes}m
                      </span>
                      <span className="text-muted block text-[0.6rem] font-bold tracking-[0.1em] uppercase">
                        {candidate.items} items
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 grid gap-2.5">
              <Toggle
                checked={calmMode}
                onChange={setCalmMode}
                label="Calm mode"
                detail={
                  ageGroup === 'kids'
                    ? 'On by default for kids. Removes hard time limits.'
                    : 'Removes hard time limits. Speed items become untimed.'
                }
              />
              {ageGroup !== 'kids' && (
                <Toggle
                  checked={leaderboardOptIn}
                  onChange={(next) => void changeLeaderboard(next)}
                  label="Demo leaderboard"
                  detail={
                    savingPreference
                      ? 'Saving preference…'
                      : profile
                        ? 'Changes save immediately. You can turn this off anytime.'
                        : 'Optional. Synthetic entries are marked. You can turn this off anytime.'
                  }
                  disabled={savingPreference}
                />
              )}
            </div>

            {error && (
              <p
                className="border-coral/40 bg-coral/10 mt-5 rounded-2xl border px-4 py-3 text-sm font-semibold"
                role="alert"
              >
                {error}
              </p>
            )}

            <Button
              size="xl"
              className="mt-6 w-full"
              onClick={() => void begin()}
              disabled={starting || savingPreference}
            >
              {starting || savingPreference ? (
                <Loader2 className="size-5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="size-5" aria-hidden="true" />
              )}
              {savingPreference
                ? 'Saving preference…'
                : starting
                  ? 'Starting…'
                  : 'Start assessment'}
            </Button>

            {ageGroup === 'kids' && (
              <p className="text-muted mt-3 text-center text-xs">
                Kids profiles keep the leaderboard off by default.
              </p>
            )}
          </section>
        )}

        {step === 1 && error && (
          <p
            className="border-coral/40 bg-coral/10 mt-4 rounded-2xl border px-4 py-3 text-sm font-semibold"
            role="alert"
          >
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
