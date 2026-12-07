import type { Metadata } from 'next';

import { OnboardingWizard } from '@/components/onboarding/onboarding-wizard';

export const metadata: Metadata = {
  title: 'Start an assessment',
  description: 'Pick an avatar, an age group, and a pace. No account required.',
};

export default function OnboardingPage() {
  return <OnboardingWizard />;
}
