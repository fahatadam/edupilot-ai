import {
  BookOpen,
  ArrowUpRight,
  Compass,
  Code2,
  FileText,
  Table2,
  Presentation,
  Check,
  Search,
  Link2,
  Target,
  LockKeyhole,
  Globe2,
} from 'lucide-react';
import s from './landing.module.css';
export function TutorPreview() {
  return (
    <div className={s.tutorPreview}>
      <div className={s.previewMiniHeader}>
        <BookOpen size={14} />
        <strong>EduTutor</strong>
        <span>ILLUSTRATIVE UI</span>
      </div>
      <div className={s.promptBubble}>Help me understand how recursion works.</div>
      <div className={s.tutorResponse}>
        <span>
          <BookOpen size={15} />
        </span>
        <div>
          <strong>A clearer way to learn.</strong>
          <p>
            Explore concepts step by step.
            <br />
            Ask follow-up questions.
            <br />
            Build your own understanding.
          </p>
          <small>Feature overview · not an AI response</small>
        </div>
      </div>
      <div className={s.previewComposer}>
        <span>Your next question starts here…</span>
        <ArrowUpRight size={16} />
      </div>
    </div>
  );
}
export function MentorMiniPreview() {
  return (
    <div className={s.mentorMiniPreview}>
      <div>
        <span>
          <Compass size={19} />
        </span>
        <p>
          YOUR NEXT CHAPTER<strong>Software engineering</strong>
        </p>
        <ArrowUpRight size={17} />
      </div>
      <ol>
        <li>
          <i />
          <span>
            Build your foundations<small>Python & problem solving</small>
          </span>
        </li>
        <li>
          <i />
          <span>
            Put your skills to work<small>A useful campus project</small>
          </span>
        </li>
        <li>
          <i />
          <span>
            Show what you can do<small>A thoughtful portfolio</small>
          </span>
        </li>
      </ol>
      <small>Example roadmap · dedicated tools planned</small>
    </div>
  );
}
export function AcademyPreview() {
  return (
    <div className={s.academyPreview}>
      <div className={s.courseArt}>
        <Code2 size={47} strokeWidth={1} />
        <span>PYTHON / FOUNDATIONS</span>
        <i />
        <i />
      </div>
      <div>
        <small>ILLUSTRATIVE COURSE</small>
        <strong>Python for Problem Solving</strong>
        <p>Build the foundations. Explore the possibilities.</p>
        <span>
          Beginner<span>Learning pathway</span>
        </span>
      </div>
    </div>
  );
}
export function ResearchPreview() {
  return (
    <div className={s.researchPreview}>
      <div>
        <Search size={13} />
        <span>Explore a research direction</span>
      </div>
      <small>YOUR INQUIRY, WITH INTENTION</small>
      <h4>
        From a broad interest
        <br />
        to a focused question.
      </h4>
      <div className={s.researchNodes}>
        <span>Discover</span>
        <i />
        <span>Question</span>
        <i />
        <span>Investigate</span>
      </div>
      <p>
        <Link2 size={13} />
        Reliable sources. Traceable citations.
      </p>
      <small>Planned workflow · no fabricated citations</small>
    </div>
  );
}
export function ExpansionPreview({ id }: { id: string }) {
  if (id === 'datalab')
    return (
      <div className={s.dataMicro}>
        <div>
          {[32, 62, 45, 80, 57, 95, 74].map((height, i) => (
            <i key={i} style={{ height: height + '%' }} />
          ))}
        </div>
        <span>EXPLORE → ANALYSE → UNDERSTAND</span>
      </div>
    );
  if (id === 'workspace')
    return (
      <div className={s.workspaceMicro}>
        {[FileText, Table2, Presentation, Code2].map((Icon, i) => (
          <span key={i}>
            <Icon size={23} strokeWidth={1.4} />
            <small>{['Write', 'Analyse', 'Present', 'Build'][i]}</small>
          </span>
        ))}
      </div>
    );
  if (id === 'talent')
    return (
      <div className={s.talentMicro}>
        <span>AY</span>
        <span>IO</span>
        <span>MK</span>
        <ArrowUpRight size={25} />
        <strong>
          Talent meets
          <br />
          possibility.
        </strong>
      </div>
    );
  if (id === 'opportunities')
    return (
      <div className={s.opportunityMicro}>
        <Target size={25} />
        <div>
          <span>Scholarships</span>
          <span>Internships</span>
          <span>Fellowships</span>
        </div>
      </div>
    );
  if (id === 'career')
    return (
      <div className={s.careerMicro}>
        <div>
          <span>YOUR NAME</span>
          <i />
          <i />
          <i />
        </div>
        <p>
          <Check size={14} />
          Your story.
          <br />
          <strong>Professionally told.</strong>
        </p>
      </div>
    );
  if (id === 'network')
    return (
      <div className={s.networkMicro}>
        <Globe2 size={62} strokeWidth={0.8} />
        <span>
          Ideas travel further
          <br />
          <strong>when we connect.</strong>
        </span>
      </div>
    );
  return (
    <div className={s.institutionMicro}>
      <LockKeyhole size={26} />
      <div>
        <strong>Insights with boundaries.</strong>
        <span>Aggregated. Approved. Private.</span>
      </div>
    </div>
  );
}
