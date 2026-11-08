'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  MapPin,
  Github,
  Linkedin,
  Globe2,
  GraduationCap,
  Award,
  LockKeyhole,
  BriefcaseBusiness,
  Pencil,
} from 'lucide-react';
import { Button } from '@edupilot/ui';
import { useDashboard } from '@/components/dashboard/dashboard-provider';
import { Avatar, Chip, DemoLabel, Empty, SectionHeader } from '@/components/dashboard/primitives';
import { ProjectCover } from './portfolio-workspace';

export function PortfolioPreview() {
  const { state } = useDashboard();
  const portfolio = state.portfolio;
  return (
    <div className="d-portfolio-preview-page">
      <div className="d-preview-toolbar">
        <Link href="/dashboard/portfolio" className="d-text-link">
          <ArrowLeft size={14} />
          Back to My Portfolio
        </Link>
        <Chip tone="neutral">
          {portfolio.visibility === 'private' ? <LockKeyhole size={11} /> : <Globe2 size={11} />}
          {portfolio.visibility === 'private'
            ? 'Private portfolio preview'
            : 'Public layout preview'}
        </Chip>
        <Button asChild variant="secondary" size="small">
          <Link href="/dashboard/portfolio">
            <Pencil size={13} />
            Edit Portfolio
          </Link>
        </Button>
      </div>
      <DemoLabel>
        Public-facing design preview with fictional data. This portfolio has not been published.
      </DemoLabel>
      <div className="d-public-portfolio">
        <nav className="d-public-nav" aria-label="Portfolio preview navigation">
          <strong>
            {portfolio.fullName.split(' ')[0]}
            <span>.</span>
          </strong>
          <div>
            <a href="#portfolio-about">About</a>
            <a href="#portfolio-projects">Projects</a>
            <a href="#portfolio-skills">Skills</a>
          </div>
          <span>STUDENT PORTFOLIO</span>
        </nav>
        <section className="d-public-hero" id="portfolio-about">
          <div>
            <span className="d-public-eyebrow">CURIOUS MIND. THOUGHTFUL BUILDER.</span>
            <h1>
              Hi, I’m {portfolio.fullName.split(' ')[0]}
              <span>.</span>
              <br />
              I’m building
              <br />
              my next chapter.
            </h1>
            <h2>{portfolio.headline}</h2>
            <p>{portfolio.biography}</p>
            <div className="d-public-location">
              <MapPin size={14} />
              {portfolio.location}
            </div>
            <a className="d-public-project-cta" href="#portfolio-projects">
              Explore my work
              <ArrowRight size={15} />
            </a>
          </div>
          <div className="d-public-avatar-art">
            <span className="d-public-orbit" />
            <Avatar src={portfolio.avatar} name={portfolio.fullName} size={150} />
            <span className="d-public-avatar-note">Learn. Build. Grow.</span>
          </div>
        </section>
        <section className="d-public-section" id="portfolio-projects">
          <SectionHeader
            title="A few things I’m building"
            description="Sample projects, thoughtful experiments and lessons along the way."
          />
          <div className="d-project-grid">
            {portfolio.projects.map((project) => (
              <article className="d-public-project" key={project.id}>
                <ProjectCover project={project} />
                <div>
                  <Chip tone="neutral">Demonstration project</Chip>
                  <h3>{project.title}</h3>
                  <p>{project.description}</p>
                  <div className="d-tag-list">
                    {project.technologies.map((tech, i) => (
                      <Chip tone="neutral" key={`${tech}-${i}`}>
                        {tech}
                      </Chip>
                    ))}
                  </div>
                  <div className="d-project-links">
                    {project.githubUrl && (
                      <a href={project.githubUrl} target="_blank" rel="noreferrer">
                        <Github size={14} />
                        View code
                        <ArrowUpRight size={13} />
                      </a>
                    )}
                    {project.liveUrl && (
                      <a href={project.liveUrl} target="_blank" rel="noreferrer">
                        <Globe2 size={14} />
                        Live demo
                        <ArrowUpRight size={13} />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
          {!portfolio.projects.length && (
            <Empty
              title="A new project is taking shape"
              description="Sample projects will appear here when you add them in the local editor."
            />
          )}
        </section>
        <section className="d-public-section d-public-skills" id="portfolio-skills">
          <SectionHeader
            title="Skills I’m growing"
            description="A snapshot of sample interests and self-selected proficiency."
          />
          <div>
            {portfolio.skills.map((skill) => (
              <article key={skill.id}>
                <strong>{skill.name}</strong>
                <span>
                  {skill.category} · {skill.proficiency}
                </span>
              </article>
            ))}
          </div>
        </section>
        <section className="d-public-section">
          <div className="d-two-columns">
            <div>
              <SectionHeader title="My academic foundation" />
              {portfolio.education.map((item) => (
                <article className="d-public-entry" key={item.id}>
                  <GraduationCap size={23} />
                  <div>
                    <h3>{item.institution}</h3>
                    <p>
                      {item.degree} · {item.department}
                    </p>
                    <span>
                      {item.academicLevel} · Expected graduation {item.graduationYear}
                    </span>
                  </div>
                </article>
              ))}
            </div>
            <div>
              <SectionHeader title="Learning along the way" />
              {portfolio.certifications.map((item) => (
                <article className="d-public-entry" key={item.id}>
                  <Award size={23} />
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.organisation}</p>
                    <span>Sample entry · not verified</span>
                    {item.credentialUrl && (
                      <a
                        className="d-text-link"
                        href={item.credentialUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Credential link
                        <ArrowUpRight size={13} />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
        {portfolio.experience.length > 0 && (
          <section className="d-public-section">
            <SectionHeader title="Experience & contribution" />
            {portfolio.experience.map((item) => (
              <article className="d-public-entry" key={item.id}>
                <BriefcaseBusiness size={23} />
                <div>
                  <h3>
                    {item.position} · {item.organisation}
                  </h3>
                  <span>
                    {item.startDate} — {item.endDate || 'Present'}
                  </span>
                  <p>{item.description}</p>
                </div>
              </article>
            ))}
          </section>
        )}
        <footer className="d-public-footer">
          <div>
            <strong>Always learning. Always building.</strong>
            <p>A demonstration student portfolio, designed with EduPilot AI.</p>
          </div>
          <div>
            {portfolio.socialLinks.github && (
              <a
                href={portfolio.socialLinks.github}
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub"
              >
                <Github size={19} />
              </a>
            )}
            {portfolio.socialLinks.linkedin && (
              <a
                href={portfolio.socialLinks.linkedin}
                target="_blank"
                rel="noreferrer"
                aria-label="LinkedIn"
              >
                <Linkedin size={19} />
              </a>
            )}
            {portfolio.socialLinks.website && (
              <a
                href={portfolio.socialLinks.website}
                target="_blank"
                rel="noreferrer"
                aria-label="Personal website"
              >
                <Globe2 size={19} />
              </a>
            )}
            <Link href="/dashboard">
              EduPilot AI
              <ArrowUpRight size={13} />
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
