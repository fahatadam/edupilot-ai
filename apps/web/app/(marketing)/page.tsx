import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Compass,
  ShieldCheck,
  Sparkles,
  BriefcaseBusiness,
} from 'lucide-react';
import { Brand } from '@/components/brand';
import { Button, Badge, Card } from '@edupilot/ui';
export default function Landing() {
  return (
    <>
      <header className="marketing-header">
        <Brand />
        <nav aria-label="Main navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#tools">Your toolkit</a>
          <Link href="/login">Sign in</Link>
          <Button asChild size="small">
            <Link href="/register">
              Get started <ArrowRight size={16} />
            </Link>
          </Button>
        </nav>
      </header>
      <main id="main">
        <section className="hero container">
          <div className="hero-copy">
            <Badge>Built for your university journey</Badge>
            <h1>
              Big ambitions.
              <br />A smarter way
              <br />
              to <span>get there.</span>
            </h1>
            <p>
              Understand your courses. Build skills that matter. Find your direction. Meet the
              academic companion that connects it all.
            </p>
            <div className="hero-actions">
              <Button asChild>
                <Link href="/register">
                  Start your journey <ArrowRight size={18} />
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <a href="#tools">Explore EduPilot</a>
              </Button>
            </div>
            <div className="hero-note">
              <ShieldCheck size={18} />
              Your learning journey stays yours.
            </div>
          </div>
          <div className="journey-board" aria-label="Your connected learning journey">
            <div className="board-heading">
              <span className="eyebrow">YOUR NEXT CHAPTER</span>
              <span className="board-dot" />
            </div>
            <h2>
              From student
              <br />
              to what comes next.
            </h2>
            <div className="journey-line">
              {[
                {
                  icon: BookOpen,
                  step: '01 · UNDERSTAND',
                  title: 'Make learning click',
                  text: 'Explore concepts with EduTutor.',
                },
                {
                  icon: Compass,
                  step: '02 · FIND DIRECTION',
                  title: 'A plan with purpose',
                  text: 'Shape your path with your Mentor.',
                },
                {
                  icon: BriefcaseBusiness,
                  step: '03 · BUILD YOUR FUTURE',
                  title: 'Show what you can do',
                  text: 'Build skills and a portfolio.',
                },
              ].map(({ icon: Icon, step, title, text }) => (
                <div key={step} className="journey-step">
                  <span className="journey-icon">
                    <Icon />
                  </span>
                  <div>
                    <small>{step}</small>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="board-footer">
              <Sparkles size={16} />
              One connected academic journey.
            </div>
          </div>
        </section>
        <div className="pilot-strip container">
          <span>STARTING CLOSE TO HOME</span>
          <p>
            Designed for Nigerian students. Initial pilot:{' '}
            <strong>Federal University Dutse.</strong>
          </p>
        </div>
        <section id="tools" className="section container">
          <div className="section-heading">
            <div>
              <span className="eyebrow">MEET YOUR TOOLKIT</span>
              <h2>
                Support for the work.
                <br />
                Direction for the future.
              </h2>
            </div>
            <p>Purpose-built tools that work together, at every step of your student journey.</p>
          </div>
          <div className="tool-grid">
            {[
              {
                name: 'EduTutor',
                icon: BookOpen,
                text: 'Work through difficult topics, ask follow-up questions and develop your understanding.',
                tag: 'Academic support',
              },
              {
                name: 'EduPilot Mentor',
                icon: Compass,
                text: 'Connect your interests and academic goals with practical next steps for your career.',
                tag: 'Personal direction',
              },
              {
                name: 'Learning Academy',
                icon: BriefcaseBusiness,
                text: 'Build practical skills, complete projects and bring your progress into your portfolio.',
                tag: 'Skills development',
              },
            ].map(({ name, icon: Icon, text, tag }) => (
              <Card key={name} className="tool-card">
                <span className="tool-icon">
                  <Icon />
                </span>
                <small>{tag}</small>
                <h3>{name}</h3>
                <p>{text}</p>
                <Link href="/register">
                  Explore your potential <ArrowRight size={16} />
                </Link>
              </Card>
            ))}
          </div>
        </section>
        <section id="how-it-works" className="section journey-section">
          <div className="container">
            <span className="eyebrow">A CLEAR WAY FORWARD</span>
            <h2>Your goals. Your pace. Your journey.</h2>
            <div className="steps-grid">
              {[
                'Tell us about your studies and interests.',
                'Get support with learning and career planning.',
                'Build projects and share your work when you choose.',
              ].map((text, i) => (
                <div key={text}>
                  <span className="step-number">0{i + 1}</span>
                  <p>{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="section container trust-section">
          <ShieldCheck size={40} />
          <div>
            <h2>Built around your trust.</h2>
            <p>
              Your academic profile and AI conversations are private. You choose which portfolio
              items to make public.
            </p>
            <p className="muted">
              AI guidance supports your judgement. Always verify important academic information.
            </p>
          </div>
        </section>
        <section className="container landing-cta">
          <div>
            <span className="eyebrow">LET’S MAKE PROGRESS</span>
            <h2>
              Your future starts with
              <br />
              the next small step.
            </h2>
          </div>
          <Button asChild>
            <Link href="/register">
              Create your account <ArrowRight size={18} />
            </Link>
          </Button>
        </section>
      </main>
      <footer className="marketing-footer container">
        <Brand />
        <p>Learn Smarter. Research Better. Build Your Future.</p>
        <span>© {new Date().getFullYear()} EduPilot AI</span>
      </footer>
    </>
  );
}
