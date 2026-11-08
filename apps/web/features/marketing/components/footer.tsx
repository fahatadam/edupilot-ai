import Link from 'next/link';
import { ArrowUpRight, Plus } from 'lucide-react';
import { LandingBrand } from './primitives';
import { InfoDialog } from './info-dialog';
import s from './landing.module.css';
const platform = [
  { name: 'EduTutor', href: '#module-edututor' },
  { name: 'ResearchMate', href: '#module-researchmate' },
  { name: 'DataLab', href: '#module-datalab' },
  { name: 'EduWorkspace', href: '#module-workspace' },
  { name: 'Learning Academy', href: '#module-academy' },
  { name: 'EduPilot Mentor', href: '#mentor' },
];
const career = [
  { name: 'CareerPilot', href: '#module-career' },
  { name: 'My Portfolio', href: '/portfolio' },
  { name: 'OpportunityHub', href: '#module-opportunities' },
  { name: 'EduTalent Network', href: '#module-talent' },
  { name: 'Global Student Network', href: '#module-network' },
];
const faqs = [
  {
    question: 'Where do I start?',
    answer:
      'Create an account, verify your email and set up your academic profile. EduPilot AI begins with a student MVP focused on profiles, private tutor and mentor conversations, course discovery and basic portfolios. Account and AI access require configured services.',
  },
  {
    question: 'Are all eleven modules available?',
    answer:
      'No. The platform is being built in phases. ResearchMate, DataLab, EduWorkspace, career and opportunity tools, communities and institutional analytics are coming soon. Dedicated roadmaps, document uploads and academy lessons are also planned.',
  },
  {
    question: 'Can my university read my AI conversations?',
    answer:
      'Private AI conversations and personal consultations are not automatically accessible to university administrators. You control which portfolio items you make public. Future institutional insights will require appropriate approval and privacy controls.',
  },
  {
    question: 'Can AI replace academic or career judgement?',
    answer:
      'AI is a support tool, not a guarantee of accuracy, academic success or employment. Verify important information against trustworthy sources and use guidance alongside your own judgement and advice from educators or professionals.',
  },
];
export function Footer() {
  return (
    <footer className={s.footer}>
      <div className={s.container}>
        <section id="faq" className={s.faqSection}>
          <div>
            <span className={s.eyebrow}>A LITTLE MORE CLARITY</span>
            <h2>
              Good questions.
              <br />
              <em>Thoughtful answers.</em>
            </h2>
          </div>
          <div>
            {faqs.map(({ question, answer }) => (
              <details key={question}>
                <summary>
                  {question}
                  <Plus size={18} />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <div className={s.footerMain}>
          <div className={s.footerBrand}>
            <LandingBrand />
            <p>
              Learn Smarter.
              <br />
              Research Better.
              <br />
              Build Your Future.
            </p>
            <span>
              Academic intelligence.
              <br />
              Real-world ambition.
            </span>
          </div>
          <div className={s.footerColumn}>
            <h3>Platform</h3>
            {platform.map(({ name, href }) => (
              <a key={name} href={href}>
                {name}
              </a>
            ))}
          </div>
          <div className={s.footerColumn}>
            <h3>Career</h3>
            {career.map(({ name, href }) => (
              <Link key={name} href={href}>
                {name}
              </Link>
            ))}
          </div>
          <div className={s.footerColumn}>
            <h3>Company</h3>
            <a href="#about">About Us</a>
            <InfoDialog
              subtle
              title="Contact EduPilot AI"
              description="Official contact details are coming soon"
              label="Contact"
            >
              <p>
                EduPilot AI is preparing its student MVP. Official support and contact channels will
                be published before pilot invitations begin.
              </p>
              <p>No enquiry has been submitted through this information panel.</p>
            </InfoDialog>
            <a href="#institutions">Partnerships</a>
            <a href="#institutions">For Institutions</a>
          </div>
          <div className={s.footerColumn}>
            <h3>Resources</h3>
            <InfoDialog
              subtle
              title="Help Centre"
              description="Support resources are being prepared"
              label="Help Centre"
            >
              <p>
                For now, start with the landing page FAQs. Account access requires email
                verification; password recovery is available from the sign-in page once
                authentication is configured.
              </p>
              <p>A dedicated support centre is coming soon.</p>
              <Link href="/forgot-password" className={s.textLink}>
                Password recovery
                <ArrowUpRight size={15} />
              </Link>
            </InfoDialog>
            <a href="#faq">FAQs</a>
            <a
              href="https://github.com/fahatadam/edupilot-ai/tree/main/docs"
              target="_blank"
              rel="noreferrer"
            >
              Documentation
              <ArrowUpRight size={12} />
            </a>
          </div>
        </div>
        <div className={s.footerBottom}>
          <span>© {new Date().getFullYear()} EduPilot AI. All rights reserved.</span>
          <div>
            <InfoDialog
              subtle
              title="Privacy Policy"
              description="A full public policy is in preparation"
              label="Privacy Policy"
            >
              <p>
                The foundation keeps student profiles, learning records and AI conversations
                private. Portfolio items are private by default, with explicit public visibility
                choices.
              </p>
              <p>
                Universities do not automatically receive private student consultations. Configured
                AI services process the content you submit; deployment-specific provider data
                handling and retention must be explained before the pilot.
              </p>
              <p>
                The complete policy, retention periods and official privacy contact will be
                published before public launch.
              </p>
            </InfoDialog>
            <InfoDialog
              subtle
              title="Terms of Service"
              description="Public service terms are in preparation"
              label="Terms of Service"
            >
              <p>
                EduPilot AI is a student MVP in development. Some tools are coming soon, and sample
                previews illustrate the intended experience.
              </p>
              <p>
                AI guidance does not guarantee accuracy, grades or employment. Verify important
                academic information and use the platform responsibly.
              </p>
              <p>Complete service terms will be published before public launch.</p>
            </InfoDialog>
            <InfoDialog
              subtle
              title="Cookie Policy"
              description="Current session handling and planned policy"
              label="Cookie Policy"
            >
              <p>
                Account access uses necessary session cookies to keep you signed in securely. The
                landing page does not add advertising trackers, analytics cookies or a consent
                banner for services it does not use.
              </p>
              <p>
                The complete deployment-specific cookie policy will be published before public
                launch.
              </p>
            </InfoDialog>
          </div>
          <span className={s.footerLocation}>
            Built for the next generation. Starting in Nigeria.
          </span>
        </div>
      </div>
    </footer>
  );
}
