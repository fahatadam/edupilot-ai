import {
  Building2,
  ShieldCheck,
  LockKeyhole,
  GraduationCap,
  BriefcaseBusiness,
  Activity,
} from 'lucide-react';
import { SectionHeading } from './primitives';
import { Reveal } from './reveal';
import { InfoDialog } from './info-dialog';
import s from './landing.module.css';
export function InstitutionSection() {
  return (
    <section id="institutions" className={s.institutionSection}>
      <div className={s.container}>
        <Reveal className={s.institutionGrid}>
          <div>
            <SectionHeading
              eyebrow="FOR UNIVERSITIES & EDUCATIONAL PARTNERS"
              title={
                <>
                  Supporting a more
                  <br />
                  <em>
                    connected student
                    <br />
                    development experience.
                  </em>
                </>
              }
            >
              An opportunity to connect academic support, practical skills and career readiness —
              while keeping students at the centre.
            </SectionHeading>
            <div className={s.institutionBenefits}>
              <span>
                <GraduationCap size={18} />
                Skills & academic support
              </span>
              <span>
                <BriefcaseBusiness size={18} />
                Career readiness
              </span>
              <span>
                <Activity size={18} />
                Learning engagement
              </span>
              <span>
                <Building2 size={18} />
                Approved aggregate insights
              </span>
            </div>
            <InfoDialog
              title="Institutional partnerships"
              description="A planned opportunity for educational collaboration"
              label="Explore Institutional Partnerships"
            >
              <p>
                EduPilot AI’s initial focus is Nigerian university students, with a planned pilot at
                Federal University Dutse. No existing university partnership is claimed.
              </p>
              <p>
                Future collaboration can support practical learning resources, student development
                and approved aggregated insights. Institutional tools are coming soon.
              </p>
              <p>
                Partnership enquiries are not open yet. Official contact details and participation
                requirements will be published before invitations begin.
              </p>
              <p>
                <strong>
                  Private student AI consultations will not be automatically accessible to
                  administrators.
                </strong>
              </p>
            </InfoDialog>
          </div>
          <div className={s.institutionVisual}>
            <div className={s.institutionIllustration}>
              <span>EDUCATION, WITH A WIDER HORIZON.</span>
              <svg viewBox="0 0 440 240" fill="none" aria-hidden="true">
                <path
                  d="m62 102 158-73 158 73H62Zm22 15h272M51 212h338M39 225h362M91 117v94M130 117v94M201 117v94M240 117v94M311 117v94M350 117v94"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path
                  d="M95 101h250M220 28V4l34 10-34 9M61 181h24M356 181h25M62 190h24M356 190h25M180 212v-50a40 40 0 0 1 80 0v50"
                  stroke="currentColor"
                />
                <path
                  d="M160 102v110M280 102v110M61 102v110M379 102v110"
                  stroke="currentColor"
                  opacity=".25"
                />
                <circle cx="220" cy="75" r="12" stroke="currentColor" />
              </svg>
              <div>
                <Building2 size={17} />
                <strong>Institutional tools</strong>
                <span>Coming soon</span>
              </div>
            </div>
            <div className={s.privacyCard}>
              <span>
                <ShieldCheck size={23} />
              </span>
              <div>
                <h3>
                  Better support.
                  <br />
                  Clear privacy boundaries.
                </h3>
                <p>
                  Private AI conversations and personal consultations are not automatically
                  accessible to university administrators.
                </p>
                <small>
                  <LockKeyhole size={12} />
                  Student privacy is part of the foundation.
                </small>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
