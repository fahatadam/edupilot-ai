'use client';
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from '@edupilot/ui';
import { POLICY_VERSION } from '@edupilot/validators';
import s from './auth.module.css';
export function PolicyDialog({ policy }: { policy: 'terms' | 'privacy' }) {
  const title = policy === 'terms' ? 'Terms of Service' : 'Privacy Policy';
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className={s.policyButton}>
          {title}
        </button>
      </DialogTrigger>
      <DialogContent className={s.policyDialog}>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>
          Current pilot disclosure. Full public policies are being prepared.
        </DialogDescription>
        <div className={s.policyBody}>
          {policy === 'terms' ? (
            <>
              <p>
                EduPilot AI is a student MVP in development. Available workflows depend on
                configured services. Planned tools are labelled coming soon, and dashboard previews
                are illustrations.
              </p>
              <p>
                Keep your account credentials secure and use the platform responsibly. AI guidance
                can contain errors and does not guarantee academic results, scholarships or
                employment. Verify important information against trustworthy sources and follow your
                institution’s academic integrity rules.
              </p>
              <p>
                Creating an account requires email verification. Password recovery uses private,
                time-limited links managed by Supabase Auth. Optional product communications are
                separate from necessary account messages.
              </p>
              <p>
                Complete public terms, deployment-specific responsibilities and official support
                contacts will be published before public launch.
              </p>
            </>
          ) : (
            <>
              <p>
                Registration collects your name, email, phone number and academic background.
                Interests, development goals, learning preferences and display name are optional.
                Supabase Auth manages your email credentials; the application never stores your
                password in student profile tables.
              </p>
              <p>
                Academic profiles, contact details, learning records and AI conversations stay
                private under student ownership policies. Universities do not automatically receive
                your private consultations. Selecting a portfolio preference does not publish your
                private records; individual portfolio items require explicit public visibility.
              </p>
              <p>
                Configured AI providers process content you submit to AI features. Sessions use
                necessary HttpOnly cookies, and temporary verification and recovery state uses
                encrypted cookies. Registration drafts are held in memory while you complete the
                form.
              </p>
              <p>
                Product announcements require your separate, optional consent. Security and
                account-related messages, including verification and recovery emails, are necessary
                to provide account access.
              </p>
              <p>
                The complete policy, deployment-specific provider handling, retention periods,
                access and deletion procedures, and official privacy contact remain to be published
                before the public pilot.
              </p>
            </>
          )}
        </div>
        <p className={s.policyVersion}>Pilot disclosure version: {POLICY_VERSION}</p>
      </DialogContent>
    </Dialog>
  );
}
