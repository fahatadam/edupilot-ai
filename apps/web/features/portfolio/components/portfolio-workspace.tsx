'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import {
  ArrowUpRight,
  ArrowRight,
  Plus,
  Pencil,
  Trash2,
  Copy,
  Eye,
  FolderKanban,
  MapPin,
  GraduationCap,
  Award,
  BriefcaseBusiness,
  Globe2,
  Github,
  Linkedin,
  Check,
  Circle,
  LockKeyhole,
  Layers3,
} from 'lucide-react';
import { Button, Tabs, TabsList, TabsTrigger, TabsContent } from '@edupilot/ui';
import type { Portfolio, Project } from '@/types/dashboard';
import { useDashboard } from '@/components/dashboard/dashboard-provider';
import {
  Avatar,
  Chip,
  DemoLabel,
  Empty,
  Modal,
  PageHeader,
  Panel,
  ProgressRing,
  SectionHeader,
  Toggle,
  copyText,
} from '@/components/dashboard/primitives';
import { ImagePicker } from '@/components/dashboard/image-picker';
import {
  introductionSchema,
  projectSchema,
  educationSchema,
  skillSchema,
  certificationSchema,
  experienceSchema,
  socialLinksSchema,
} from '@/lib/dashboard/validation';
import { portfolioCompleteness, displayDate } from '@/lib/dashboard/state';
import { EntityForm } from './entity-form';

type Editor =
  | { kind: 'intro' | 'social' }
  | { kind: 'project' | 'skill' | 'education' | 'certificate' | 'experience'; id?: string };
type Collection = 'projects' | 'skills' | 'education' | 'certifications' | 'experience';
const labels = {
  intro: 'Personal introduction',
  social: 'Social links',
  project: 'Project',
  skill: 'Skill',
  education: 'Education',
  certificate: 'Certification',
  experience: 'Experience',
};
const uid = () => globalThis.crypto.randomUUID();

export function ProjectCover({ project }: { project: Project }) {
  return (
    <div className={`d-project-cover d-art-${project.accent}`}>
      {project.image ? (
        <Image
          src={project.image}
          alt={`${project.title} preview`}
          width={800}
          height={400}
          unoptimized
        />
      ) : (
        <>
          <div className="d-art-grid" />
          <div className="d-project-mockup" aria-hidden="true">
            <span>
              <i />
              <i />
              <i />
            </span>
            <div>
              <FolderKanban size={22} />
              <b>{project.title}</b>
              <div className="d-project-mock-lines">
                <i />
                <i />
                <i />
              </div>
            </div>
          </div>
          <span className="d-project-cover-label">SAMPLE PROJECT</span>
        </>
      )}
    </div>
  );
}

export function PortfolioWorkspace({ initialTab = 'overview' }: { initialTab?: string }) {
  const { state, updatePortfolio, toast } = useDashboard();
  const portfolio = state.portfolio;
  const [tab, setTab] = useState(initialTab);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [draftImage, setDraftImage] = useState('');
  const [removing, setRemoving] = useState<{
    collection: Collection;
    id: string;
    label: string;
  } | null>(null);
  const progress = portfolioCompleteness(portfolio);
  const close = () => setEditor(null);
  function edit(value: Editor) {
    setDraftImage(
      value.kind === 'intro'
        ? portfolio.avatar
        : value.kind === 'project'
          ? (portfolio.projects.find((item) => item.id === value.id)?.image ?? '')
          : '',
    );
    setEditor(value);
  }
  function save(patch: Partial<Portfolio>) {
    updatePortfolio({ ...portfolio, ...patch });
    close();
  }
  function remove() {
    if (!removing) return;
    const next = { ...portfolio };
    switch (removing.collection) {
      case 'projects':
        next.projects = portfolio.projects.filter((item) => item.id !== removing.id);
        break;
      case 'skills':
        next.skills = portfolio.skills.filter((item) => item.id !== removing.id);
        break;
      case 'education':
        next.education = portfolio.education.filter((item) => item.id !== removing.id);
        break;
      case 'certifications':
        next.certifications = portfolio.certifications.filter((item) => item.id !== removing.id);
        break;
      case 'experience':
        next.experience = portfolio.experience.filter((item) => item.id !== removing.id);
        break;
    }
    updatePortfolio(next);
    setRemoving(null);
  }
  function copyLink() {
    void copyText(
      `${window.location.origin}/dashboard/portfolio/preview`,
      () => toast('Demonstration link copied. This is a local preview, not a published portfolio.'),
      () => toast('Clipboard unavailable. Open the preview and copy its address.', 'error'),
    );
  }
  function editorForm() {
    if (!editor) return null;
    switch (editor.kind) {
      case 'intro':
        return (
          <EntityForm
            schema={introductionSchema}
            initial={{
              fullName: portfolio.fullName,
              headline: portfolio.headline,
              biography: portfolio.biography,
              location: portfolio.location,
            }}
            fields={[
              { key: 'fullName', label: 'Full name' },
              { key: 'headline', label: 'Professional headline' },
              { key: 'biography', label: 'Biography', type: 'textarea', optional: true },
              { key: 'location', label: 'Location', optional: true },
            ]}
            onCancel={close}
            onSave={(value) => save({ ...value, avatar: draftImage })}
          >
            <div className="d-editor-image">
              <Avatar name={portfolio.fullName} src={draftImage} size={58} />
              <ImagePicker onChange={setDraftImage} />
              <span>Image stays in this preview.</span>
            </div>
          </EntityForm>
        );
      case 'social':
        return (
          <EntityForm
            schema={socialLinksSchema}
            initial={portfolio.socialLinks}
            fields={[
              { key: 'linkedin', label: 'LinkedIn URL', type: 'url', optional: true },
              { key: 'github', label: 'GitHub URL', type: 'url', optional: true },
              { key: 'website', label: 'Personal website', type: 'url', optional: true },
            ]}
            onCancel={close}
            onSave={(value) => save({ socialLinks: value })}
          />
        );
      case 'project': {
        const current = portfolio.projects.find((item) => item.id === editor.id);
        return (
          <EntityForm
            schema={projectSchema}
            initial={{
              title: current?.title ?? '',
              description: current?.description ?? '',
              technologies: current?.technologies.join(', ') ?? '',
              githubUrl: current?.githubUrl ?? '',
              liveUrl: current?.liveUrl ?? '',
            }}
            fields={[
              { key: 'title', label: 'Project name' },
              {
                key: 'technologies',
                label: 'Technologies',
                placeholder: 'React, TypeScript, CSS',
                optional: true,
              },
              { key: 'description', label: 'Project description', type: 'textarea' },
              { key: 'githubUrl', label: 'GitHub URL', type: 'url', optional: true },
              { key: 'liveUrl', label: 'Live demo URL', type: 'url', optional: true },
            ]}
            onCancel={close}
            onSave={(value) => {
              const project: Project = {
                ...value,
                id: current?.id ?? uid(),
                technologies: value.technologies
                  .split(',')
                  .map((item) => item.trim())
                  .filter(Boolean),
                image: draftImage,
                accent: current?.accent ?? 'blue',
              };
              save({
                projects: current
                  ? portfolio.projects.map((item) => (item.id === current.id ? project : item))
                  : [...portfolio.projects, project],
              });
            }}
          >
            <div className="d-editor-image">
              {draftImage && (
                <Image
                  src={draftImage}
                  alt="Local project image preview"
                  width={80}
                  height={50}
                  unoptimized
                />
              )}
              <ImagePicker project label="Choose project image" onChange={setDraftImage} />
              {draftImage && (
                <Button
                  type="button"
                  variant="ghost"
                  size="small"
                  onClick={() => setDraftImage('')}
                >
                  Remove image
                </Button>
              )}
            </div>
          </EntityForm>
        );
      }
      case 'skill': {
        const current = portfolio.skills.find((item) => item.id === editor.id);
        return (
          <EntityForm
            schema={skillSchema}
            initial={{
              name: current?.name ?? '',
              category: current?.category ?? 'Technical',
              proficiency: current?.proficiency ?? 'Beginner',
            }}
            fields={[
              { key: 'name', label: 'Skill name' },
              {
                key: 'category',
                label: 'Skill category',
                type: 'select',
                options: ['Technical', 'Digital', 'Research', 'Professional'],
              },
              {
                key: 'proficiency',
                label: 'Proficiency level',
                type: 'select',
                options: ['Beginner', 'Intermediate', 'Advanced'],
              },
            ]}
            onCancel={close}
            onSave={(value) => {
              const skill = {
                ...value,
                id: current?.id ?? uid(),
                progress:
                  current?.proficiency === value.proficiency
                    ? current.progress
                    : { Beginner: 30, Intermediate: 65, Advanced: 90 }[value.proficiency],
              };
              save({
                skills: current
                  ? portfolio.skills.map((item) => (item.id === current.id ? skill : item))
                  : [...portfolio.skills, skill],
              });
            }}
          />
        );
      }
      case 'education': {
        const current = portfolio.education.find((item) => item.id === editor.id);
        return (
          <EntityForm
            schema={educationSchema}
            initial={{
              institution: current?.institution ?? state.student.university,
              degree: current?.degree ?? state.student.programme,
              department: current?.department ?? state.student.department,
              academicLevel: current?.academicLevel ?? state.student.academicLevel,
              graduationYear: String(current?.graduationYear ?? state.student.graduationYear),
            }}
            fields={[
              { key: 'institution', label: 'Institution' },
              { key: 'degree', label: 'Degree or programme' },
              { key: 'department', label: 'Department' },
              { key: 'academicLevel', label: 'Academic level' },
              { key: 'graduationYear', label: 'Graduation year', type: 'number' },
            ]}
            onCancel={close}
            onSave={(value) => {
              const item = { ...value, id: current?.id ?? uid() };
              save({
                education: current
                  ? portfolio.education.map((entry) => (entry.id === current.id ? item : entry))
                  : [...portfolio.education, item],
              });
            }}
          />
        );
      }
      case 'certificate': {
        const current = portfolio.certifications.find((item) => item.id === editor.id);
        return (
          <EntityForm
            schema={certificationSchema}
            initial={{
              title: current?.title ?? '',
              organisation: current?.organisation ?? '',
              issueDate: current?.issueDate ?? '',
              credentialUrl: current?.credentialUrl ?? '',
            }}
            fields={[
              { key: 'title', label: 'Certificate title' },
              { key: 'organisation', label: 'Issuing organisation' },
              { key: 'issueDate', label: 'Issue date', type: 'date' },
              { key: 'credentialUrl', label: 'Credential URL', type: 'url', optional: true },
            ]}
            onCancel={close}
            onSave={(value) => {
              const item = { ...value, id: current?.id ?? uid() };
              save({
                certifications: current
                  ? portfolio.certifications.map((entry) =>
                      entry.id === current.id ? item : entry,
                    )
                  : [...portfolio.certifications, item],
              });
            }}
          />
        );
      }
      case 'experience': {
        const current = portfolio.experience.find((item) => item.id === editor.id);
        return (
          <EntityForm
            schema={experienceSchema}
            initial={{
              position: current?.position ?? '',
              organisation: current?.organisation ?? '',
              description: current?.description ?? '',
              startDate: current?.startDate ?? '',
              endDate: current?.endDate ?? '',
            }}
            fields={[
              { key: 'position', label: 'Position' },
              { key: 'organisation', label: 'Organisation' },
              { key: 'description', label: 'Experience description', type: 'textarea' },
              { key: 'startDate', label: 'Start date', type: 'month' },
              { key: 'endDate', label: 'End date', type: 'month', optional: true },
            ]}
            onCancel={close}
            onSave={(value) => {
              const item = { ...value, id: current?.id ?? uid() };
              save({
                experience: current
                  ? portfolio.experience.map((entry) => (entry.id === current.id ? item : entry))
                  : [...portfolio.experience, item],
              });
            }}
          />
        );
      }
    }
  }
  function entryActions(
    kind: Exclude<Editor['kind'], 'intro' | 'social'>,
    collection: Collection,
    id: string,
    label: string,
  ) {
    return (
      <div className="d-entry-actions">
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Edit ${label}`}
          onClick={() => edit({ kind, id })}
        >
          <Pencil size={14} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Delete ${label}`}
          onClick={() => setRemoving({ collection, id, label })}
        >
          <Trash2 size={14} />
        </Button>
      </div>
    );
  }
  const checklist = [
    {
      title: 'Personal introduction',
      done: !!portfolio.biography && !!portfolio.headline,
      editor: { kind: 'intro' } as Editor,
    },
    {
      title: 'Education',
      done: !!portfolio.education.length,
      editor: { kind: 'education' } as Editor,
    },
    { title: 'Skills', done: !!portfolio.skills.length, editor: { kind: 'skill' } as Editor },
    { title: 'Projects', done: !!portfolio.projects.length, editor: { kind: 'project' } as Editor },
    {
      title: 'Experience',
      done: !!portfolio.experience.length,
      editor: { kind: 'experience' } as Editor,
    },
    {
      title: 'Professional links',
      done: Object.values(portfolio.socialLinks).some(Boolean),
      editor: { kind: 'social' } as Editor,
    },
  ];
  return (
    <div className="d-portfolio-page">
      <PageHeader
        eyebrow="LET YOUR WORK TELL YOUR STORY"
        title="My Portfolio"
        description="Bring your skills, projects and learning into a professional story you can be proud of."
      >
        <Button variant="secondary" onClick={copyLink}>
          <Copy size={14} />
          Copy demo link
        </Button>
        <Button asChild>
          <Link href="/dashboard/portfolio/preview">
            <Eye size={15} />
            Preview Portfolio
          </Link>
        </Button>
      </PageHeader>
      <section className="d-portfolio-hero">
        <Avatar src={portfolio.avatar} name={portfolio.fullName} size={75} />
        <div>
          <h2>{portfolio.fullName}</h2>
          <p>{portfolio.headline}</p>
          <span>
            <MapPin size={12} />
            {portfolio.location}
          </span>
          <button className="d-text-link d-link-button" onClick={() => edit({ kind: 'intro' })}>
            <Pencil size={12} />
            Edit introduction
          </button>
        </div>
        <div className="d-portfolio-hero-progress">
          <ProgressRing value={progress} label="Portfolio completeness" size={79} />
          <span>Portfolio complete</span>
        </div>
      </section>
      <div className="d-portfolio-visibility">
        <span>
          {portfolio.visibility === 'private' ? <LockKeyhole size={17} /> : <Globe2 size={17} />}
          <strong>
            {portfolio.visibility === 'private' ? 'Private portfolio' : 'Public layout preview'}
          </strong>
          <small>Local preference only. Nothing is published.</small>
        </span>
        <Toggle
          label="Public portfolio preview"
          checked={portfolio.visibility === 'public'}
          onChange={(checked) =>
            updatePortfolio({ ...portfolio, visibility: checked ? 'public' : 'private' })
          }
        />
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="tabs-list d-tabs d-portfolio-tabs">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="projects">Projects ({portfolio.projects.length})</TabsTrigger>
          <TabsTrigger value="skills">Skills</TabsTrigger>
          <TabsTrigger value="education">Education</TabsTrigger>
          <TabsTrigger value="certificates">Certificates</TabsTrigger>
          <TabsTrigger value="experience">Experience</TabsTrigger>
          <TabsTrigger value="links">Social Links</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <div className="d-portfolio-overview-grid">
            <Panel>
              <SectionHeader title="A little about you">
                <Button variant="ghost" size="small" onClick={() => edit({ kind: 'intro' })}>
                  <Pencil size={13} />
                  Edit
                </Button>
              </SectionHeader>
              <p className="d-body-copy">
                {portfolio.biography ||
                  'Write a short introduction about what you enjoy learning and building.'}
              </p>
              <div className="d-portfolio-overview-counts">
                {[
                  { label: 'Projects', value: portfolio.projects.length, icon: FolderKanban },
                  { label: 'Skills', value: portfolio.skills.length, icon: Layers3 },
                  { label: 'Certificates', value: portfolio.certifications.length, icon: Award },
                  {
                    label: 'Experience',
                    value: portfolio.experience.length,
                    icon: BriefcaseBusiness,
                  },
                ].map((item) => (
                  <button key={item.label} onClick={() => setTab(item.label.toLowerCase())}>
                    <item.icon size={16} />
                    <strong>{item.value}</strong>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
              <SectionHeader title="A glimpse of your work">
                <button className="d-text-link d-link-button" onClick={() => setTab('projects')}>
                  View projects
                  <ArrowUpRight size={14} />
                </button>
              </SectionHeader>
              <div className="d-portfolio-work-preview">
                {portfolio.projects.slice(0, 2).map((project) => (
                  <button key={project.id} onClick={() => setTab('projects')}>
                    <span className={`d-icon-tile d-tile-${project.accent}`}>
                      <FolderKanban size={18} />
                    </span>
                    <div>
                      <strong>{project.title}</strong>
                      <span>{project.technologies.join(' · ')}</span>
                    </div>
                    <ArrowRight size={15} />
                  </button>
                ))}
              </div>
            </Panel>
            <Panel>
              <SectionHeader
                title="Make your story complete"
                description="A little context helps your work speak for itself."
              />
              <div className="d-portfolio-checklist">
                {checklist.map((item) => (
                  <button key={item.title} onClick={() => edit(item.editor)}>
                    {item.done ? <Check size={16} /> : <Circle size={16} />}
                    <span>{item.title}</span>
                    <small>{item.done ? 'Review' : 'Add'}</small>
                  </button>
                ))}
              </div>
              <DemoLabel>Calculated from populated local sections.</DemoLabel>
            </Panel>
          </div>
        </TabsContent>
        <TabsContent value="projects">
          <SectionHeader
            title="Things you’ve built"
            description="Explain the problem, your approach and what you learned."
          >
            <Button size="small" onClick={() => edit({ kind: 'project' })}>
              <Plus size={14} />
              Add project
            </Button>
          </SectionHeader>
          {portfolio.projects.length ? (
            <div className="d-project-grid">
              {portfolio.projects.map((project) => (
                <article className="d-project-card" key={project.id}>
                  <ProjectCover project={project} />
                  <div>
                    <div className="d-project-card-title">
                      <h3>{project.title}</h3>
                      {entryActions('project', 'projects', project.id, project.title)}
                    </div>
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
                          <ArrowUpRight size={12} />
                        </a>
                      )}
                      {project.liveUrl && (
                        <a href={project.liveUrl} target="_blank" rel="noreferrer">
                          <Globe2 size={14} />
                          Live demo
                          <ArrowUpRight size={12} />
                        </a>
                      )}
                      {!project.githubUrl && !project.liveUrl && (
                        <Chip tone="neutral">Demonstration project</Chip>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <Panel>
              <Empty
                title="Your next project belongs here"
                description="Add a project and explain what you built or learned."
              >
                <Button onClick={() => edit({ kind: 'project' })}>
                  Add your first sample project
                </Button>
              </Empty>
            </Panel>
          )}
        </TabsContent>
        <TabsContent value="skills">
          <Panel>
            <SectionHeader
              title="Skills you’re developing"
              description="Self-selected sample proficiency levels, not assessed abilities."
            >
              <Button size="small" onClick={() => edit({ kind: 'skill' })}>
                <Plus size={14} />
                Add skill
              </Button>
            </SectionHeader>
            {portfolio.skills.length ? (
              <div className="d-portfolio-skill-list">
                {portfolio.skills.map((skill) => (
                  <div key={skill.id}>
                    <span className="d-skill-letter">{skill.name.slice(0, 2)}</span>
                    <div>
                      <strong>{skill.name}</strong>
                      <span>{skill.category} Skills</span>
                    </div>
                    <Chip tone="neutral">{skill.proficiency}</Chip>
                    {entryActions('skill', 'skills', skill.id, skill.name)}
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                title="What are you learning?"
                description="Add your technical, digital, research or professional skills."
              />
            )}
          </Panel>
        </TabsContent>
        <TabsContent value="education">
          <Panel>
            <SectionHeader title="Your academic foundation">
              <Button size="small" onClick={() => edit({ kind: 'education' })}>
                <Plus size={14} />
                Add education
              </Button>
            </SectionHeader>
            {portfolio.education.length ? (
              portfolio.education.map((item) => (
                <article className="d-portfolio-entry" key={item.id}>
                  <span className="d-icon-tile">
                    <GraduationCap size={21} />
                  </span>
                  <div>
                    <h3>{item.institution}</h3>
                    <p>
                      {item.degree} · {item.department}
                    </p>
                    <span>
                      {item.academicLevel} · Expected graduation {item.graduationYear}
                    </span>
                  </div>
                  {entryActions('education', 'education', item.id, item.institution)}
                </article>
              ))
            ) : (
              <Empty
                title="Add your education"
                description="Any institution or programme is welcome in this demonstration."
              />
            )}
          </Panel>
        </TabsContent>
        <TabsContent value="certificates">
          <Panel>
            <SectionHeader
              title="Your learning achievements"
              description="Sample certificates are not verified or issued by this preview."
            >
              <Button size="small" onClick={() => edit({ kind: 'certificate' })}>
                <Plus size={14} />
                Add certificate
              </Button>
            </SectionHeader>
            {portfolio.certifications.length ? (
              portfolio.certifications.map((item) => (
                <article className="d-portfolio-entry" key={item.id}>
                  <span className="d-icon-tile d-tile-amber">
                    <Award size={21} />
                  </span>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.organisation}</p>
                    <span>Issued {displayDate(item.issueDate)}</span>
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
                  {entryActions('certificate', 'certifications', item.id, item.title)}
                </article>
              ))
            ) : (
              <Empty
                title="A place for your certificates"
                description="Add a demonstration entry with an issuer and issue date."
              />
            )}
          </Panel>
        </TabsContent>
        <TabsContent value="experience">
          <Panel>
            <SectionHeader
              title="Experience worth sharing"
              description="Add work, volunteering or a student organisation role."
            >
              <Button size="small" onClick={() => edit({ kind: 'experience' })}>
                <Plus size={14} />
                Add experience
              </Button>
            </SectionHeader>
            {portfolio.experience.length ? (
              portfolio.experience.map((item) => (
                <article className="d-portfolio-entry" key={item.id}>
                  <span className="d-icon-tile d-tile-violet">
                    <BriefcaseBusiness size={21} />
                  </span>
                  <div>
                    <h3>{item.position}</h3>
                    <p>{item.organisation}</p>
                    <span>
                      {item.startDate} — {item.endDate || 'Present'}
                    </span>
                    <p>{item.description}</p>
                  </div>
                  {entryActions('experience', 'experience', item.id, item.position)}
                </article>
              ))
            ) : (
              <Empty
                title="Every experience has a story"
                description="Add a student role, volunteering experience or a practical placement."
              >
                <Button variant="secondary" onClick={() => edit({ kind: 'experience' })}>
                  Add a sample experience
                </Button>
              </Empty>
            )}
          </Panel>
        </TabsContent>
        <TabsContent value="links">
          <Panel>
            <SectionHeader
              title="Connect your professional story"
              description="Optional links to your work and professional presence."
            >
              <Button size="small" onClick={() => edit({ kind: 'social' })}>
                <Pencil size={14} />
                Edit social links
              </Button>
            </SectionHeader>
            <div className="d-social-links">
              {[
                { key: 'linkedin' as const, label: 'LinkedIn', icon: Linkedin },
                { key: 'github' as const, label: 'GitHub', icon: Github },
                { key: 'website' as const, label: 'Personal website', icon: Globe2 },
              ].map((item) => (
                <div key={item.key}>
                  <item.icon size={19} />
                  <div>
                    <strong>{item.label}</strong>
                    {portfolio.socialLinks[item.key] ? (
                      <a href={portfolio.socialLinks[item.key]} target="_blank" rel="noreferrer">
                        {portfolio.socialLinks[item.key]}
                        <ArrowUpRight size={12} />
                      </a>
                    ) : (
                      <span>No link added yet</span>
                    )}
                  </div>
                  <Button variant="ghost" size="small" onClick={() => edit({ kind: 'social' })}>
                    Edit
                  </Button>
                </div>
              ))}
            </div>
          </Panel>
        </TabsContent>
      </Tabs>
      <DemoLabel>
        All portfolio edits stay in this frontend demonstration and reset on reload.
      </DemoLabel>
      <Modal
        open={!!editor}
        onOpenChange={(open) => !open && close()}
        title={
          editor
            ? `${'id' in editor && editor.id ? 'Edit' : editor.kind === 'intro' || editor.kind === 'social' ? 'Edit' : 'Add'} ${labels[editor.kind]}`
            : 'Portfolio editor'
        }
        description="Edit your local demonstration portfolio. Nothing is uploaded or published."
        wide
      >
        {editorForm()}
      </Modal>
      <Modal
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remove ${removing?.label ?? 'this entry'}?`}
        description="This removes the entry from your local portfolio preview."
      >
        <div className="d-modal-actions">
          <Button variant="secondary" onClick={() => setRemoving(null)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={remove}>
            Remove entry
          </Button>
        </div>
      </Modal>
    </div>
  );
}
