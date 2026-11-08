'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import {
  Search,
  ArrowUpRight,
  ArrowRight,
  LifeBuoy,
  Sparkles,
  GraduationCap,
  FolderKanban,
  CheckCircle2,
  ChevronDown,
  MessageSquare,
} from 'lucide-react';
import { Button, Input, Select, Textarea } from '@edupilot/ui';
import { useDashboard } from '@/components/dashboard/dashboard-provider';
import {
  Chip,
  DemoLabel,
  Empty,
  FormField,
  Modal,
  PageHeader,
  Panel,
  SavingButton,
  SectionHeader,
} from '@/components/dashboard/primitives';
import { supportFaqs, supportGuides } from '@/data/mockSupport';
import { supportSchema } from '@/lib/dashboard/validation';
import { studentFullName } from '@/lib/dashboard/state';

type SupportValues = z.infer<typeof supportSchema>;
export function SupportWorkspace() {
  const { state } = useDashboard();
  const [search, setSearch] = useState(''),
    [guide, setGuide] = useState<string | null>(null),
    [complete, setComplete] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SupportValues>({
    resolver: zodResolver(supportSchema),
    defaultValues: {
      name: studentFullName(state.student),
      email: state.student.email,
      topic: '',
      message: '',
    },
    mode: 'onBlur',
  });
  const filtered = supportFaqs.filter((faq) =>
    `${faq.question} ${faq.answer} ${faq.category}`.toLowerCase().includes(search.toLowerCase()),
  );
  const selectedGuide = supportGuides.find((item) => item.id === guide);
  const icons = [LifeBuoy, Sparkles, GraduationCap, FolderKanban];
  return (
    <div className="d-support-page">
      <PageHeader
        eyebrow="A LITTLE GUIDANCE GOES A LONG WAY"
        title="Help and Support"
        description="Find your way, get a little clarity and keep moving forward."
      />
      <section className="d-support-banner">
        <span>
          <LifeBuoy size={25} />
        </span>
        <h2>How can we help you grow?</h2>
        <p>Search the guides and answers for this frontend workspace.</p>
        <div className="d-search-input">
          <Search size={18} />
          <Input
            aria-label="Search help"
            placeholder="Search a question, tool or topic…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </section>
      <SectionHeader
        title="A good place to begin"
        description="Short guides to the student experience."
      />
      <div className="d-guide-grid">
        {supportGuides.map((item, index) => {
          const Icon = icons[index] ?? LifeBuoy;
          return (
            <button key={item.id} onClick={() => setGuide(item.id)}>
              <span
                className={`d-icon-tile d-tile-${index === 1 ? 'violet' : index === 2 ? 'cyan' : index === 3 ? 'amber' : 'blue'}`}
              >
                <Icon size={21} />
              </span>
              <h3>{item.title}</h3>
              <p>{item.subtitle}</p>
              <span>
                Read the guide
                <ArrowUpRight size={13} />
              </span>
            </button>
          );
        })}
      </div>
      <div className="d-support-content">
        <Panel>
          <SectionHeader
            title="A few helpful answers"
            description={`${filtered.length} ${filtered.length === 1 ? 'answer' : 'answers'} for the frontend demonstration`}
          />
          {filtered.length ? (
            <div className="d-faq-list">
              {filtered.map((faq) => (
                <details key={faq.question}>
                  <summary>
                    {faq.question}
                    <ChevronDown size={16} />
                  </summary>
                  <Chip tone="neutral">{faq.category}</Chip>
                  <p>{faq.answer}</p>
                </details>
              ))}
            </div>
          ) : (
            <Empty
              title="No answers match yet"
              description="Try a tool name or a shorter search term."
            >
              <Button variant="secondary" onClick={() => setSearch('')}>
                Clear help search
              </Button>
            </Empty>
          )}
        </Panel>
        <Panel id="contact-support">
          <SectionHeader
            title="Contact support — preview"
            description="Try a locally validated support form. No message is sent."
          />
          {complete ? (
            <div className="d-support-success" role="status">
              <CheckCircle2 size={35} />
              <h3>Message preview complete</h3>
              <p>Your message passed local validation. No ticket was created or email sent.</p>
              <Button
                variant="secondary"
                onClick={() => {
                  reset();
                  setComplete(false);
                }}
              >
                Preview another message
              </Button>
            </div>
          ) : (
            <form noValidate onSubmit={handleSubmit(() => setComplete(true))}>
              <div className="d-support-form-fields">
                <FormField label="Your name" htmlFor="support-name" error={errors.name?.message}>
                  <Input
                    id="support-name"
                    aria-invalid={!!errors.name}
                    aria-describedby={errors.name ? 'support-name-error' : undefined}
                    {...register('name')}
                  />
                </FormField>
                <FormField
                  label="Email address"
                  htmlFor="support-email"
                  error={errors.email?.message}
                >
                  <Input
                    id="support-email"
                    type="email"
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? 'support-email-error' : undefined}
                    {...register('email')}
                  />
                </FormField>
                <FormField label="Topic" htmlFor="support-topic" error={errors.topic?.message}>
                  <Select
                    id="support-topic"
                    aria-invalid={!!errors.topic}
                    aria-describedby={errors.topic ? 'support-topic-error' : undefined}
                    {...register('topic')}
                  >
                    <option value="">Choose a topic</option>
                    <option>Getting started</option>
                    <option>Learning Academy</option>
                    <option>Profile and portfolio</option>
                    <option>EduTutor and Mentor</option>
                    <option>Something else</option>
                  </Select>
                </FormField>
                <FormField
                  label="Your message"
                  htmlFor="support-message"
                  error={errors.message?.message}
                >
                  <Textarea
                    id="support-message"
                    rows={5}
                    maxLength={2000}
                    placeholder="What would you like help with?"
                    aria-invalid={!!errors.message}
                    aria-describedby={errors.message ? 'support-message-error' : undefined}
                    {...register('message')}
                  />
                </FormField>
              </div>
              <SavingButton saving={isSubmitting} type="submit" className="full-width">
                <MessageSquare size={15} />
                Preview support message
              </SavingButton>
              <DemoLabel>Demonstration only. No email or support ticket.</DemoLabel>
            </form>
          )}
        </Panel>
      </div>
      <Modal
        open={!!guide}
        onOpenChange={(open) => !open && setGuide(null)}
        title={selectedGuide?.title ?? 'Getting started guide'}
        description={selectedGuide?.subtitle ?? 'Explore the local student workspace.'}
      >
        <ol className="d-guide-steps">
          {selectedGuide?.steps.map((step, index) => (
            <li key={step}>
              <span>{index + 1}</span>
              <p>{step}</p>
            </li>
          ))}
        </ol>
        {selectedGuide && (
          <div className="d-modal-actions">
            <Button asChild>
              <Link href={selectedGuide.href}>
                {selectedGuide.action}
                <ArrowRight size={14} />
              </Link>
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
