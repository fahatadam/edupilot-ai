'use client';

import Link from 'next/link';
import { ArrowLeft, ArrowRight, Sparkles, Check, Circle } from 'lucide-react';
import { Button } from '@edupilot/ui';
import { futureModules } from '@/data/dashboardNavigation';
import { Chip, PageHeader, Panel } from '@/components/dashboard/primitives';

export function ComingSoon({ moduleId }: { moduleId: string }) {
  const item = futureModules.find((module) => module.id === moduleId);
  if (!item) return null;
  const Icon = item.icon;
  return (
    <div className="d-coming-page">
      <PageHeader
        eyebrow="MORE POSSIBILITIES AHEAD"
        title={item.title}
        description="Part of the future EduPilot AI ecosystem."
      >
        <Chip tone="neutral">Coming Soon</Chip>
      </PageHeader>
      <section className="d-coming-hero">
        <div className="d-coming-copy">
          <span className="d-coming-status">
            <span />A NEW CHAPTER IS TAKING SHAPE
          </span>
          <h2>{item.purpose}</h2>
          <p>{item.description}</p>
          <div className="d-coming-actions">
            <Button asChild>
              <Link href="/dashboard">
                <ArrowLeft size={14} />
                Back to Dashboard
              </Link>
            </Button>
            <Link href="/dashboard/academy" className="d-text-link">
              Explore the Academy
              <ArrowRight size={14} />
            </Link>
          </div>
          <span className="d-coming-note">
            This module is planned. No workflow or service is available yet.
          </span>
        </div>
        <div className="d-coming-visual" aria-hidden="true">
          <span className="d-coming-orbit d-coming-orbit-outer" />
          <span className="d-coming-orbit" />
          <span className="d-coming-core">
            <Icon size={55} strokeWidth={1.1} />
          </span>
          <span className="d-coming-spark">
            <Sparkles size={18} />
          </span>
          <div className="d-coming-preview">
            <div>
              <i />
              <i />
              <i />
            </div>
            <span>
              <Check size={13} />
              <b />
              <i />
            </span>
            <span>
              <Circle size={13} />
              <b />
              <i />
            </span>
            <span>
              <Circle size={13} />
              <b />
              <i />
            </span>
          </div>
        </div>
      </section>
      <Panel>
        <h2 className="d-coming-capabilities-title">What this space is being designed for</h2>
        <div className="d-coming-capabilities">
          {item.capabilities.map((capability, index) => (
            <div key={capability}>
              <span>0{index + 1}</span>
              <h3>{capability}</h3>
              <p>Planned capability · Coming Soon</p>
            </div>
          ))}
        </div>
      </Panel>
      <div className="d-coming-mvp-note">
        <Sparkles size={18} />
        <p>
          There’s plenty to explore today. Learn with the sample Academy, try EduTutor, shape a
          roadmap or build your portfolio.
        </p>
      </div>
    </div>
  );
}
