'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import {
  Pencil,
  ArrowUpRight,
  Plus,
  UserRound,
  GraduationCap,
  Target,
  Check,
  X,
} from 'lucide-react';
import { Button, Input, Textarea } from '@edupilot/ui';
import { useDashboard } from '@/components/dashboard/dashboard-provider';
import {
  Avatar,
  Chip,
  DemoLabel,
  FormField,
  MultiSelect,
  PageHeader,
  Panel,
  ProgressBar,
  ProgressRing,
  SavingButton,
  SectionHeader,
} from '@/components/dashboard/primitives';
import { ImagePicker } from '@/components/dashboard/image-picker';
import { profileSchema } from '@/lib/dashboard/validation';
import { profileCompleteness, studentFullName } from '@/lib/dashboard/state';
import { interestOptions, goalOptions, learningStyles } from '@/data/mockStudent';
import { skillCategories } from '@/data/mockSkills';

type ProfileValues = z.infer<typeof profileSchema>;
export function StudentProfile() {
  const { state, updateStudent, toast } = useDashboard();
  const student = state.student;
  const [editing, setEditing] = useState(false),
    [interests, setInterests] = useState(student.interests),
    [goals, setGoals] = useState(student.goals),
    [avatar, setAvatar] = useState(student.avatar),
    [customInterest, setCustomInterest] = useState('');
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: student,
    mode: 'onBlur',
  });
  function cancel() {
    reset(student);
    setInterests(student.interests);
    setGoals(student.goals);
    setAvatar(student.avatar);
    setCustomInterest('');
    setEditing(false);
  }
  function start() {
    reset(student);
    setInterests(student.interests);
    setGoals(student.goals);
    setAvatar(student.avatar);
    setEditing(true);
  }
  function field(
    key: keyof ProfileValues,
    label: string,
    type = 'text',
    optional = false,
    list?: string,
  ) {
    const id = `profile-${key}`;
    return (
      <FormField
        key={key}
        label={label}
        htmlFor={id}
        optional={optional}
        error={errors[key]?.message}
      >
        <Input
          id={id}
          type={type}
          list={list}
          aria-invalid={!!errors[key]}
          aria-describedby={errors[key] ? `${id}-error` : undefined}
          readOnly={!editing}
          autoComplete={
            key === 'firstName'
              ? 'given-name'
              : key === 'lastName'
                ? 'family-name'
                : key === 'email'
                  ? 'email'
                  : key === 'phone'
                    ? 'tel'
                    : undefined
          }
          {...register(key, type === 'number' ? { valueAsNumber: true } : {})}
        />
      </FormField>
    );
  }
  return (
    <div className="d-profile-page">
      <PageHeader
        eyebrow="THE STARTING POINT IS YOU"
        title="My Profile"
        description="Your academic background, interests and ambitions. Keep your story up to date as you grow."
      >
        {editing ? (
          <Button variant="secondary" onClick={cancel}>
            <X size={14} />
            Cancel editing
          </Button>
        ) : (
          <Button onClick={start}>
            <Pencil size={14} />
            Edit Profile
          </Button>
        )}
      </PageHeader>
      <div className="d-profile-layout">
        <aside className="d-profile-aside">
          <Panel>
            <Avatar
              name={studentFullName(student)}
              src={editing ? avatar : student.avatar}
              size={88}
            />
            <h2>{studentFullName(student)}</h2>
            <p>{student.department} student</p>
            <Chip tone="neutral">{student.academicLevel}</Chip>
            {editing && <ImagePicker onChange={setAvatar} />}
            <div className="d-profile-aside-progress">
              <ProgressRing
                value={profileCompleteness(student)}
                label="Profile completeness"
                size={73}
              />
              <div>
                <strong>Your profile, taking shape</strong>
                <span>{profileCompleteness(student)}% complete</span>
              </div>
            </div>
            <Link className="d-text-link" href="/dashboard/portfolio/preview">
              View your portfolio
              <ArrowUpRight size={14} />
            </Link>
          </Panel>
          <nav className="d-profile-section-nav" aria-label="Profile sections">
            <a href="#personal-information">
              <UserRound size={16} />
              Personal information
            </a>
            <a href="#academic-information">
              <GraduationCap size={16} />
              Academic information
            </a>
            <a href="#interests-goals">
              <Target size={16} />
              Interests & goals
            </a>
            <a href="#skills">
              <Check size={16} />
              Skills
            </a>
          </nav>
          <DemoLabel>Example student. Nothing is saved to an account.</DemoLabel>
        </aside>
        <form
          noValidate
          className="d-profile-form"
          onSubmit={handleSubmit((values) => {
            updateStudent({ ...student, ...values, avatar, interests, goals });
            setEditing(false);
          })}
        >
          <Panel id="personal-information">
            <SectionHeader
              title="Personal information"
              description="The basics that make this workspace yours."
            />
            <div className="d-form-grid">
              {field('firstName', 'First name')}
              {field('lastName', 'Last name')}
              {field('middleName', 'Middle name', 'text', true)}
              {field('email', 'Email address', 'email')}
              {field('phone', 'Phone number', 'tel', true)}
              {field('country', 'Country')}
              {field('location', 'Location', 'text', true)}
            </div>
            <p className="d-profile-field-note">
              Editing an email here changes only the demonstration profile.
            </p>
          </Panel>
          <Panel id="academic-information">
            <SectionHeader
              title="Academic information"
              description="Your university journey, at a glance."
            />
            <datalist id="profile-institutions">
              <option value="Federal University Dutse" />
            </datalist>
            <datalist id="profile-programmes">
              {["Bachelor's Degree", 'HND', 'Diploma', "Master's Degree", 'PhD', 'Other'].map(
                (item) => (
                  <option key={item} value={item} />
                ),
              )}
            </datalist>
            <datalist id="profile-levels">
              {[
                '100 Level',
                '200 Level',
                '300 Level',
                '400 Level',
                '500 Level',
                '600 Level',
                'Postgraduate',
                'Other',
              ].map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
            <div className="d-form-grid">
              {field(
                'university',
                'University or institution',
                'text',
                false,
                'profile-institutions',
              )}
              {field('faculty', 'Faculty')}
              {field('department', 'Department or course of study')}
              {field('programme', 'Degree or programme', 'text', false, 'profile-programmes')}
              {field('academicLevel', 'Academic level', 'text', false, 'profile-levels')}
              {field('admissionYear', 'Admission year', 'number')}
              {field('graduationYear', 'Graduation year', 'number')}
            </div>
            <p className="d-profile-field-note">
              Students from any institution are welcome. You can enter a custom institution,
              programme or level.
            </p>
          </Panel>
          <Panel id="interests-goals">
            <SectionHeader
              title="Interests & goals"
              description="What are you curious about? What would you like to build towards?"
            />
            {editing ? (
              <>
                <MultiSelect
                  label="Areas of interest"
                  options={[...new Set([...interestOptions, ...interests])]}
                  value={interests}
                  onChange={setInterests}
                />
                <div className="d-custom-interest">
                  <Input
                    aria-label="Other area of interest"
                    placeholder="Add another interest"
                    maxLength={80}
                    value={customInterest}
                    onChange={(event) => setCustomInterest(event.target.value)}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="small"
                    disabled={!customInterest.trim()}
                    onClick={() => {
                      if (!interests.includes(customInterest.trim()))
                        setInterests([...interests, customInterest.trim()]);
                      setCustomInterest('');
                      toast('Interest added to your draft.', 'info');
                    }}
                  >
                    <Plus size={13} />
                    Add
                  </Button>
                </div>
                <MultiSelect
                  label="Development goals"
                  options={goalOptions}
                  value={goals}
                  onChange={setGoals}
                />
              </>
            ) : (
              <div className="d-readonly-interests">
                <h3>Areas of interest</h3>
                <div className="d-tag-list">
                  {student.interests.length ? (
                    student.interests.map((item) => (
                      <Chip tone="neutral" key={item}>
                        {item}
                      </Chip>
                    ))
                  ) : (
                    <p>No interests added yet.</p>
                  )}
                </div>
                <h3>Development goals</h3>
                <div className="d-tag-list">
                  {student.goals.length ? (
                    student.goals.map((item) => (
                      <Chip tone="neutral" key={item}>
                        {item}
                      </Chip>
                    ))
                  ) : (
                    <p>No goals added yet.</p>
                  )}
                </div>
              </div>
            )}
            <div className="d-profile-goals-fields">
              <FormField
                label="Career ambitions"
                htmlFor="profile-ambitions"
                optional
                error={errors.ambitions?.message}
              >
                <Textarea
                  id="profile-ambitions"
                  readOnly={!editing}
                  rows={3}
                  maxLength={1000}
                  {...register('ambitions')}
                />
              </FormField>
              <FormField label="Preferred learning style" htmlFor="profile-learningStyle" optional>
                <select
                  className="input"
                  id="profile-learningStyle"
                  disabled={!editing}
                  {...register('learningStyle')}
                >
                  <option value="">Decide later</option>
                  {learningStyles.map((style) => (
                    <option key={style}>{style}</option>
                  ))}
                </select>
              </FormField>
            </div>
          </Panel>
          <Panel id="skills">
            <SectionHeader
              title="Skills you’re developing"
              description="These sample skills are shared with your demonstration portfolio."
              href="/dashboard/portfolio?tab=skills"
              action="Edit skills"
            />
            <div className="d-profile-skill-grid">
              {skillCategories.map((category) => (
                <div key={category}>
                  <h3>{category} Skills</h3>
                  {state.portfolio.skills
                    .filter((skill) => skill.category === category)
                    .map((skill) => (
                      <div key={skill.id}>
                        <span>
                          <strong>{skill.name}</strong>
                          <small>{skill.proficiency}</small>
                        </span>
                        <ProgressBar
                          value={skill.progress}
                          label={`${skill.name} illustrative proficiency`}
                        />
                      </div>
                    ))}
                </div>
              ))}
            </div>
            <DemoLabel>Illustrative proficiency. No assessment has been performed.</DemoLabel>
          </Panel>
          {editing && (
            <div className="d-profile-save-bar">
              <p>Changes stay in this preview and reset on reload.</p>
              <Button type="button" variant="secondary" onClick={cancel}>
                Cancel
              </Button>
              <SavingButton type="submit" saving={isSubmitting}>
                Save Changes
              </SavingButton>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
