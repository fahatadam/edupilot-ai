import type { Metadata } from 'next';
import { Navbar } from '@/features/marketing/components/navbar';
import { Hero } from '@/features/marketing/components/hero';
import { TrustStrip } from '@/features/marketing/components/trust-strip';
import { ProblemSection } from '@/features/marketing/components/problem-section';
import { EcosystemSection } from '@/features/marketing/components/ecosystem-section';
import { ModulesSection } from '@/features/marketing/components/modules-section';
import { HowItWorks } from '@/features/marketing/components/how-it-works';
import { MentorShowcase } from '@/features/marketing/components/mentor-showcase';
import { LearningCareerSection } from '@/features/marketing/components/learning-career-section';
import { InstitutionSection } from '@/features/marketing/components/institution-section';
import { ImpactSection } from '@/features/marketing/components/impact-section';
import { FinalCTA } from '@/features/marketing/components/final-cta';
import { Footer } from '@/features/marketing/components/footer';
import s from '@/features/marketing/components/landing.module.css';

export const metadata: Metadata = {
  title: { absolute: 'EduPilot AI | Your Academic Journey. Your Professional Future.' },
  icons: { icon: '/edupilot-symbol.svg' },
  description:
    'One connected student success platform for AI-powered learning, personal guidance, practical skills and portfolios. Built for Nigerian university students.',
  openGraph: {
    title: 'EduPilot AI — Learn Smarter. Build Your Future.',
    description:
      'Academic intelligence meets real-world ambition. Explore your connected learning and career journey.',
    type: 'website',
    locale: 'en_NG',
  },
  twitter: {
    card: 'summary',
    title: 'EduPilot AI — Your Future Starts Here',
    description: 'Learn smarter. Research better. Build your future.',
  },
};

export default function Landing() {
  return (
    <div className={s.page}>
      <Navbar />
      <main id="main">
        <Hero />
        <TrustStrip />
        <ProblemSection />
        <EcosystemSection />
        <ModulesSection />
        <HowItWorks />
        <MentorShowcase />
        <LearningCareerSection />
        <InstitutionSection />
        <ImpactSection />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}
