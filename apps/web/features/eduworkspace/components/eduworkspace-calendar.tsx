'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BookOpenCheck,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Edit3,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { Button, Input, Select, Textarea } from '@edupilot/ui';
import { Chip, Panel, ProgressBar, SectionHeader } from '@/components/dashboard/primitives';
import {
  EduWorkspaceConfirm,
  EduWorkspaceDialog,
  EduWorkspaceEmpty,
  EduWorkspaceLayout,
} from '@/features/eduworkspace/components/eduworkspace-shell';
import { useEduWorkspace } from '@/features/eduworkspace/eduworkspace-context';
import { addDaysIso, formatDate, todayIso } from '@/features/eduworkspace/utils';
import type { CalendarEvent, CalendarEventCategory } from '@/types/eduworkspace';

const calendarViews = ['Month', 'Week', 'Day', 'Agenda'] as const;
type CalendarView = (typeof calendarViews)[number];

const eventCategories: CalendarEventCategory[] = [
  'Assignment Deadline',
  'Examination',
  'Study Session',
  'Project Deadline',
  'Academic Meeting',
  'Personal',
];

interface EventFormState {
  title: string;
  description: string;
  category: CalendarEventCategory;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  reminder: string;
  associatedTaskId: string;
  associatedProjectId: string;
  studyGoal: string;
  subject: string;
  completed: boolean;
}

function emptyEventForm(
  date: string,
  category: CalendarEventCategory = 'Study Session',
): EventFormState {
  return {
    title: '',
    description: '',
    category,
    startDate: date,
    endDate: '',
    startTime: category === 'Study Session' ? '18:00' : '09:00',
    endTime: category === 'Study Session' ? '19:00' : '10:00',
    reminder: '30 minutes before',
    associatedTaskId: '',
    associatedProjectId: '',
    studyGoal: '',
    subject: '',
    completed: false,
  };
}

function parseDate(value: string) {
  return new Date(`${value}T12:00:00`);
}

function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function startOfWeek(dateValue: string) {
  const date = parseDate(dateValue);
  const day = date.getDay();
  const offset = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + offset);
  return toIsoDate(date);
}

function eventDurationHours(event: CalendarEvent) {
  const [startHour = 0, startMinute = 0] = event.startTime.split(':').map(Number);
  const [endHour = 0, endMinute = 0] = event.endTime.split(':').map(Number);
  return Math.max(0, endHour * 60 + endMinute - (startHour * 60 + startMinute)) / 60;
}

function categoryTone(
  category: CalendarEventCategory,
): 'blue' | 'green' | 'amber' | 'neutral' | 'violet' {
  if (category === 'Study Session') return 'blue';
  if (category === 'Examination') return 'amber';
  if (category === 'Assignment Deadline' || category === 'Project Deadline') return 'violet';
  if (category === 'Academic Meeting') return 'green';
  return 'neutral';
}

function categoryShort(category: CalendarEventCategory) {
  const map: Record<CalendarEventCategory, string> = {
    'Assignment Deadline': 'Assignment',
    Examination: 'Exam',
    'Study Session': 'Study',
    'Project Deadline': 'Project',
    'Academic Meeting': 'Meeting',
    Personal: 'Personal',
  };
  return map[category];
}

export function EduWorkspaceCalendar() {
  const { state, createEvent, updateEvent, deleteEvent } = useEduWorkspace();
  const [view, setView] = useState<CalendarView>('Month');
  const [anchorDate, setAnchorDate] = useState(() => todayIso());
  const [categoryFilter, setCategoryFilter] = useState<'All' | CalendarEventCategory>('All');
  const [statusMessage, setStatusMessage] = useState('');
  const [eventDialogOpen, setEventDialogOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [eventForm, setEventForm] = useState<EventFormState>(() => emptyEventForm(todayIso()));
  const [eventError, setEventError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CalendarEvent | null>(null);
  const [detailEvent, setDetailEvent] = useState<CalendarEvent | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('new') === '1') {
      setEditingEvent(null);
      setEventForm(emptyEventForm(todayIso(), 'Study Session'));
      setEventDialogOpen(true);
    }
  }, []);

  const today = todayIso();
  const filteredEvents = useMemo(
    () =>
      [...state.events]
        .filter((event) => categoryFilter === 'All' || event.category === categoryFilter)
        .sort((first, second) =>
          `${first.startDate}${first.startTime}`.localeCompare(
            `${second.startDate}${second.startTime}`,
          ),
        ),
    [categoryFilter, state.events],
  );

  const monthDays = useMemo(() => {
    const anchor = parseDate(anchorDate);
    const firstOfMonth = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 12);
    const start = parseDate(startOfWeek(toIsoDate(firstOfMonth)));
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(date.getDate() + index);
      const iso = toIsoDate(date);
      return {
        date: iso,
        dayNumber: date.getDate(),
        inMonth: date.getMonth() === anchor.getMonth(),
        events: filteredEvents.filter((event) => event.startDate === iso),
      };
    });
  }, [anchorDate, filteredEvents]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(anchorDate);
    return Array.from({ length: 7 }, (_, index) => {
      const date = addDaysIso(start, index);
      return { date, events: filteredEvents.filter((event) => event.startDate === date) };
    });
  }, [anchorDate, filteredEvents]);

  const dayEvents = filteredEvents.filter((event) => event.startDate === anchorDate);
  const agendaEvents = filteredEvents.filter((event) => event.startDate >= today);
  const studySessions = state.events
    .filter((event) => event.category === 'Study Session')
    .sort((first, second) =>
      `${first.startDate}${first.startTime}`.localeCompare(
        `${second.startDate}${second.startTime}`,
      ),
    );
  const plannedStudyHours = studySessions
    .filter((event) => event.startDate >= today && !event.completed)
    .reduce((total, event) => total + eventDurationHours(event), 0);
  const completedStudySessions = studySessions.filter((event) => event.completed).length;
  const todaysActivities = state.events.filter((event) => event.startDate === today);
  const upcomingDeadlines = state.events.filter(
    (event) =>
      ['Assignment Deadline', 'Project Deadline', 'Examination'].includes(event.category) &&
      event.startDate >= today,
  );

  function announce(message: string) {
    setStatusMessage(message);
  }

  function navigate(direction: -1 | 1) {
    if (view === 'Month') {
      const date = parseDate(anchorDate);
      date.setMonth(date.getMonth() + direction);
      setAnchorDate(toIsoDate(date));
    } else if (view === 'Week') {
      setAnchorDate(addDaysIso(anchorDate, direction * 7));
    } else if (view === 'Day') {
      setAnchorDate(addDaysIso(anchorDate, direction));
    } else {
      setAnchorDate(direction < 0 ? addDaysIso(today, -30) : addDaysIso(today, 30));
    }
  }

  function openNewEvent(category: CalendarEventCategory = 'Study Session', date = anchorDate) {
    setEditingEvent(null);
    setEventForm(emptyEventForm(date, category));
    setEventError('');
    setEventDialogOpen(true);
  }

  function openEditEvent(event: CalendarEvent) {
    setEditingEvent(event);
    setEventForm({
      title: event.title,
      description: event.description,
      category: event.category,
      startDate: event.startDate,
      endDate: event.endDate ?? '',
      startTime: event.startTime,
      endTime: event.endTime,
      reminder: event.reminder,
      associatedTaskId: event.associatedTaskId ?? '',
      associatedProjectId: event.associatedProjectId ?? '',
      studyGoal: event.studyGoal ?? '',
      subject: event.subject ?? '',
      completed: event.completed,
    });
    setEventError('');
    setEventDialogOpen(true);
  }

  function submitEvent() {
    if (!eventForm.title.trim()) {
      setEventError('Enter an event title.');
      return;
    }
    if (!eventForm.startDate) {
      setEventError('Choose a start date.');
      return;
    }
    if (eventForm.endDate && eventForm.endDate < eventForm.startDate) {
      setEventError('The end date cannot be before the start date.');
      return;
    }
    if (eventForm.endTime <= eventForm.startTime) {
      setEventError('The end time must be after the start time.');
      return;
    }
    const payload = {
      title: eventForm.title.trim(),
      description: eventForm.description.trim(),
      category: eventForm.category,
      startDate: eventForm.startDate,
      endDate: eventForm.endDate || undefined,
      startTime: eventForm.startTime,
      endTime: eventForm.endTime,
      reminder: eventForm.reminder,
      associatedTaskId: eventForm.associatedTaskId || undefined,
      associatedProjectId: eventForm.associatedProjectId || undefined,
      studyGoal:
        eventForm.category === 'Study Session'
          ? eventForm.studyGoal.trim() || undefined
          : undefined,
      subject:
        eventForm.category === 'Study Session' ? eventForm.subject.trim() || undefined : undefined,
      completed: eventForm.completed,
    };
    if (editingEvent) {
      updateEvent({ ...editingEvent, ...payload });
      announce(`Updated "${payload.title}" in this browser preview.`);
    } else {
      createEvent(payload);
      announce(`Added "${payload.title}" to the local calendar.`);
    }
    setEventDialogOpen(false);
  }

  function renderEventItem(event: CalendarEvent, compact = false) {
    return (
      <article
        className={`ew-calendar-event ${compact ? 'ew-calendar-event-compact' : ''}`}
        key={event.id}
      >
        <div className="ew-calendar-event-main">
          <span
            className={`ew-event-dot ew-event-${categoryTone(event.category)}`}
            aria-hidden="true"
          />
          <div>
            <strong className={event.completed ? 'ew-completed-text' : ''}>{event.title}</strong>
            <span>
              {event.startTime} - {event.endTime}
              {event.subject ? ` - ${event.subject}` : ''}
            </span>
          </div>
        </div>
        <div className="ew-inline-actions">
          <Chip tone={categoryTone(event.category)}>{categoryShort(event.category)}</Chip>
          {!compact && (
            <>
              <Button
                variant="ghost"
                size="small"
                aria-label={`View details for ${event.title}`}
                onClick={() => setDetailEvent(event)}
              >
                Details
              </Button>
              <Button
                variant="ghost"
                size="small"
                aria-label={`Edit ${event.title}`}
                onClick={() => openEditEvent(event)}
              >
                <Edit3 size={14} aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="small"
                aria-label={`Delete ${event.title}`}
                onClick={() => setDeleteTarget(event)}
              >
                <Trash2 size={14} aria-hidden="true" />
              </Button>
            </>
          )}
        </div>
      </article>
    );
  }

  const anchorLabel =
    view === 'Month'
      ? formatDate(anchorDate, { month: 'long', year: 'numeric' })
      : view === 'Week'
        ? `${formatDate(weekDays[0]!.date)} - ${formatDate(weekDays[6]!.date)}`
        : view === 'Day'
          ? formatDate(anchorDate, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })
          : 'Upcoming agenda';

  return (
    <EduWorkspaceLayout
      title="Calendar and Study Planner"
      description="Plan assignment deadlines, examination dates, study sessions, project milestones and academic meetings in one local preview calendar."
      breadcrumb="Calendar and Study Planner"
      actions={
        <>
          <Button variant="secondary" onClick={() => openNewEvent('Study Session')}>
            <BookOpenCheck size={15} aria-hidden="true" />
            Plan Study Session
          </Button>
          <Button onClick={() => openNewEvent('Assignment Deadline')}>
            <Plus size={15} aria-hidden="true" />
            Add Event
          </Button>
        </>
      }
    >
      {statusMessage && (
        <p className="ew-status-note" role="status">
          {statusMessage}
        </p>
      )}

      <section className="ew-stat-grid ew-stat-grid-5" aria-label="Schedule overview">
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <CalendarDays size={18} />
          </span>
          <div>
            <span>Today&apos;s Activities</span>
            <strong>{todaysActivities.length}</strong>
            <small>Events scheduled today</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <CalendarClock size={18} />
          </span>
          <div>
            <span>Upcoming Deadlines</span>
            <strong>{upcomingDeadlines.length}</strong>
            <small>Deadlines and exams ahead</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <Clock3 size={18} />
          </span>
          <div>
            <span>Study Hours Planned</span>
            <strong>{plannedStudyHours.toFixed(1)}h</strong>
            <small>Upcoming study sessions</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <Check size={18} />
          </span>
          <div>
            <span>Completed Sessions</span>
            <strong>{completedStudySessions}</strong>
            <small>Finished sample sessions</small>
          </div>
        </div>
        <div className="ew-stat-card ew-stat-static">
          <span className="ew-stat-icon">
            <Target size={18} />
          </span>
          <div>
            <span>Weekly Schedule</span>
            <strong>
              {
                filteredEvents.filter(
                  (event) =>
                    event.startDate >= startOfWeek(today) &&
                    event.startDate <= addDaysIso(startOfWeek(today), 6),
                ).length
              }
            </strong>
            <small>Events this week</small>
          </div>
        </div>
      </section>

      <div className="ew-calendar-controls">
        <div className="ew-segmented-tabs" role="tablist" aria-label="Calendar view">
          {calendarViews.map((item) => (
            <button
              type="button"
              role="tab"
              aria-selected={view === item}
              key={item}
              onClick={() => setView(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="ew-calendar-nav">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous period"
            onClick={() => navigate(-1)}
          >
            <ChevronLeft size={17} aria-hidden="true" />
          </Button>
          <strong>{anchorLabel}</strong>
          <Button variant="ghost" size="icon" aria-label="Next period" onClick={() => navigate(1)}>
            <ChevronRight size={17} aria-hidden="true" />
          </Button>
          <Button variant="secondary" size="small" onClick={() => setAnchorDate(today)}>
            Today
          </Button>
        </div>
        <Select
          aria-label="Filter event categories"
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value as typeof categoryFilter)}
        >
          <option value="All">All categories</option>
          {eventCategories.map((category) => (
            <option key={category}>{category}</option>
          ))}
        </Select>
      </div>

      <div className="ew-calendar-layout">
        <Panel className="ew-calendar-main">
          {view === 'Month' && (
            <div className="ew-month-grid" role="grid" aria-label={anchorLabel}>
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                <div className="ew-month-heading" key={day} role="columnheader">
                  {day}
                </div>
              ))}
              {monthDays.map((day) => (
                <div
                  className={`ew-month-cell ${day.inMonth ? '' : 'ew-month-outside'} ${day.date === today ? 'ew-month-today' : ''}`}
                  key={day.date}
                  role="gridcell"
                  aria-label={`${formatDate(day.date)} - ${day.events.length} events`}
                >
                  <button
                    type="button"
                    className="ew-month-date"
                    onClick={() => {
                      setAnchorDate(day.date);
                      setView('Day');
                    }}
                  >
                    {day.dayNumber}
                  </button>
                  {day.events.slice(0, 3).map((event) => (
                    <button
                      type="button"
                      key={event.id}
                      className={`ew-month-event ew-event-bg-${categoryTone(event.category)}`}
                      onClick={() => setDetailEvent(event)}
                      title={`${event.startTime} - ${event.title}`}
                    >
                      {event.startTime} {event.title}
                    </button>
                  ))}
                  {day.events.length > 3 && (
                    <span className="ew-month-more">+{day.events.length - 3} more</span>
                  )}
                </div>
              ))}
            </div>
          )}

          {view === 'Week' && (
            <div className="ew-week-grid">
              {weekDays.map((day) => (
                <section
                  key={day.date}
                  className={day.date === today ? 'ew-week-today' : ''}
                  aria-label={formatDate(day.date)}
                >
                  <header>
                    <strong>{formatDate(day.date, { weekday: 'short' })}</strong>
                    <span>{formatDate(day.date, { month: 'short', day: 'numeric' })}</span>
                  </header>
                  {day.events.length === 0 ? (
                    <p className="ew-inline-note">No events</p>
                  ) : (
                    day.events.map((event) => renderEventItem(event, true))
                  )}
                </section>
              ))}
            </div>
          )}

          {view === 'Day' && (
            <div className="ew-day-view">
              <SectionHeader
                title={formatDate(anchorDate, { weekday: 'long', month: 'long', day: 'numeric' })}
                description={`${dayEvents.length} scheduled item(s)`}
              >
                <Button size="small" onClick={() => openNewEvent('Study Session', anchorDate)}>
                  <Plus size={14} aria-hidden="true" />
                  Add to day
                </Button>
              </SectionHeader>
              {dayEvents.length === 0 ? (
                <EduWorkspaceEmpty
                  title="Nothing scheduled for this day"
                  description="Add an event or choose another date in the calendar."
                />
              ) : (
                <div className="ew-day-event-list">
                  {dayEvents.map((event) => renderEventItem(event))}
                </div>
              )}
            </div>
          )}

          {view === 'Agenda' && (
            <div>
              <SectionHeader
                title="Upcoming agenda"
                description="Events from today onwards, grouped chronologically."
              />
              {agendaEvents.length === 0 ? (
                <EduWorkspaceEmpty
                  title="No upcoming events"
                  description="Add an event to begin planning."
                />
              ) : (
                <div className="ew-agenda-list">
                  {agendaEvents.map((event) => (
                    <div className="ew-agenda-day" key={event.id}>
                      <div className="ew-agenda-date">
                        <strong>{formatDate(event.startDate, { weekday: 'short' })}</strong>
                        <span>
                          {formatDate(event.startDate, { month: 'short', day: 'numeric' })}
                        </span>
                      </div>
                      {renderEventItem(event)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </Panel>

        <aside className="ew-calendar-side">
          <Panel>
            <SectionHeader
              title="Today's activities"
              description={formatDate(today, { weekday: 'long', month: 'long', day: 'numeric' })}
            />
            {todaysActivities.length ? (
              <div className="ew-day-event-list">
                {todaysActivities.map((event) => renderEventItem(event, true))}
              </div>
            ) : (
              <p className="ew-inline-note">No activities scheduled for today.</p>
            )}
          </Panel>
          <Panel>
            <SectionHeader
              title="Study planner"
              description="Upcoming focus sessions and completed counts."
            />
            <div className="ew-study-summary">
              <div>
                <span>Planned study hours</span>
                <strong>{plannedStudyHours.toFixed(1)}h</strong>
              </div>
              <ProgressBar
                value={Math.min(100, Math.round((plannedStudyHours / 8) * 100))}
                label="Weekly study plan progress against 8 hours"
              />
              <small>{completedStudySessions} completed sample session(s)</small>
            </div>
            <div className="ew-study-session-list">
              {studySessions.slice(0, 5).map((session) => (
                <article key={session.id} className="ew-study-session-card">
                  <div>
                    <strong>{session.title}</strong>
                    <span>
                      {formatDate(session.startDate)} - {session.startTime} to {session.endTime}
                    </span>
                    {session.subject && <small>{session.subject}</small>}
                    {session.studyGoal && <small>Goal: {session.studyGoal}</small>}
                  </div>
                  <Button
                    variant={session.completed ? 'secondary' : 'primary'}
                    size="small"
                    onClick={() => {
                      updateEvent({ ...session, completed: !session.completed });
                      announce(
                        session.completed
                          ? 'Study session reopened.'
                          : 'Study session marked complete in preview.',
                      );
                    }}
                  >
                    {session.completed ? 'Completed' : 'Mark done'}
                  </Button>
                </article>
              ))}
            </div>
            <Button variant="secondary" size="small" onClick={() => openNewEvent('Study Session')}>
              <Plus size={14} aria-hidden="true" />
              Plan study session
            </Button>
          </Panel>
          <Panel>
            <SectionHeader
              title="Upcoming deadlines"
              description="Assignments, projects and examinations."
            />
            {upcomingDeadlines.length ? (
              <ul className="ew-compact-list">
                {upcomingDeadlines.slice(0, 5).map((event) => (
                  <li key={event.id}>
                    <div>
                      <strong>{event.title}</strong>
                      <span>
                        {formatDate(event.startDate)} - {event.startTime}
                      </span>
                    </div>
                    <Chip tone={categoryTone(event.category)}>{categoryShort(event.category)}</Chip>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ew-inline-note">No upcoming deadlines in the sample calendar.</p>
            )}
          </Panel>
          <Panel>
            <SectionHeader title="Calendar boundary" description="Honest preview behaviour" />
            <p className="ew-inline-note">
              Calendar events are stored locally in this browser. External calendar synchronization
              is not connected and no reminders are sent.
            </p>
            <Link className="d-text-link" href="/dashboard/workspace/tasks">
              Open tasks and assignments
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          </Panel>
        </aside>
      </div>

      <EduWorkspaceDialog
        open={eventDialogOpen}
        onOpenChange={setEventDialogOpen}
        title={editingEvent ? 'Edit calendar event' : 'Add calendar event'}
        description="Events are stored in this browser preview. No external calendar or reminder service is connected."
        wide
      >
        <div className="ew-form-grid ew-form-grid-2">
          <div className="ew-form-span-2">
            <label className="ew-field-label" htmlFor="event-title">
              Event title *
            </label>
            <Input
              id="event-title"
              value={eventForm.title}
              onChange={(event) => setEventForm({ ...eventForm, title: event.target.value })}
              aria-invalid={Boolean(eventError)}
            />
          </div>
          <div className="ew-form-span-2">
            <label className="ew-field-label" htmlFor="event-description">
              Description
            </label>
            <Textarea
              id="event-description"
              rows={3}
              value={eventForm.description}
              onChange={(event) => setEventForm({ ...eventForm, description: event.target.value })}
            />
          </div>
          <div>
            <label className="ew-field-label" htmlFor="event-category">
              Event category
            </label>
            <Select
              id="event-category"
              value={eventForm.category}
              onChange={(event) =>
                setEventForm({
                  ...eventForm,
                  category: event.target.value as CalendarEventCategory,
                })
              }
            >
              {eventCategories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="ew-field-label" htmlFor="event-reminder">
              Reminder
            </label>
            <Select
              id="event-reminder"
              value={eventForm.reminder}
              onChange={(event) => setEventForm({ ...eventForm, reminder: event.target.value })}
            >
              <option>No reminder</option>
              <option>15 minutes before</option>
              <option>30 minutes before</option>
              <option>1 hour before</option>
              <option>Same day</option>
              <option>1 day before</option>
              <option>2 days before</option>
            </Select>
          </div>
          <div>
            <label className="ew-field-label" htmlFor="event-start-date">
              Start date *
            </label>
            <Input
              id="event-start-date"
              type="date"
              value={eventForm.startDate}
              onChange={(event) => setEventForm({ ...eventForm, startDate: event.target.value })}
            />
          </div>
          <div>
            <label className="ew-field-label" htmlFor="event-end-date">
              End date (optional)
            </label>
            <Input
              id="event-end-date"
              type="date"
              value={eventForm.endDate}
              onChange={(event) => setEventForm({ ...eventForm, endDate: event.target.value })}
            />
          </div>
          <div>
            <label className="ew-field-label" htmlFor="event-start-time">
              Start time *
            </label>
            <Input
              id="event-start-time"
              type="time"
              value={eventForm.startTime}
              onChange={(event) => setEventForm({ ...eventForm, startTime: event.target.value })}
            />
          </div>
          <div>
            <label className="ew-field-label" htmlFor="event-end-time">
              End time *
            </label>
            <Input
              id="event-end-time"
              type="time"
              value={eventForm.endTime}
              onChange={(event) => setEventForm({ ...eventForm, endTime: event.target.value })}
            />
          </div>
          {eventForm.category === 'Study Session' && (
            <>
              <div>
                <label className="ew-field-label" htmlFor="event-subject">
                  Subject
                </label>
                <Input
                  id="event-subject"
                  value={eventForm.subject}
                  onChange={(event) => setEventForm({ ...eventForm, subject: event.target.value })}
                  placeholder="e.g. CSC 302 - Database Systems"
                />
              </div>
              <div>
                <label className="ew-field-label" htmlFor="event-study-goal">
                  Study goal
                </label>
                <Input
                  id="event-study-goal"
                  value={eventForm.studyGoal}
                  onChange={(event) =>
                    setEventForm({ ...eventForm, studyGoal: event.target.value })
                  }
                  placeholder="e.g. Complete two past-question sections"
                />
              </div>
            </>
          )}
          <div>
            <label className="ew-field-label" htmlFor="event-task">
              Associated task
            </label>
            <Select
              id="event-task"
              value={eventForm.associatedTaskId}
              onChange={(event) =>
                setEventForm({ ...eventForm, associatedTaskId: event.target.value })
              }
            >
              <option value="">No linked task</option>
              {state.tasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.title}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="ew-field-label" htmlFor="event-project">
              Associated project
            </label>
            <Select
              id="event-project"
              value={eventForm.associatedProjectId}
              onChange={(event) =>
                setEventForm({ ...eventForm, associatedProjectId: event.target.value })
              }
            >
              <option value="">No linked project</option>
              {state.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.title}
                </option>
              ))}
            </Select>
          </div>
          <label className="ew-checkbox-row ew-form-span-2">
            <input
              type="checkbox"
              checked={eventForm.completed}
              onChange={(event) => setEventForm({ ...eventForm, completed: event.target.checked })}
            />
            Mark this event as completed
          </label>
        </div>
        {eventError && <p className="ew-error-text">{eventError}</p>}
        <div className="ew-dialog-actions">
          <Button variant="secondary" onClick={() => setEventDialogOpen(false)}>
            Cancel
          </Button>
          <Button onClick={submitEvent}>{editingEvent ? 'Save event' : 'Add event'}</Button>
        </div>
      </EduWorkspaceDialog>

      <EduWorkspaceDialog
        open={Boolean(detailEvent)}
        onOpenChange={(open) => !open && setDetailEvent(null)}
        title={detailEvent?.title ?? 'Event details'}
        description={
          detailEvent
            ? `${formatDate(detailEvent.startDate)} - ${detailEvent.startTime} to ${detailEvent.endTime}`
            : ''
        }
      >
        {detailEvent && (
          <>
            <div className="ew-chip-row">
              <Chip tone={categoryTone(detailEvent.category)}>{detailEvent.category}</Chip>
              <Chip tone={detailEvent.completed ? 'green' : 'neutral'}>
                {detailEvent.completed ? 'Completed' : 'Planned'}
              </Chip>
            </div>
            <p>{detailEvent.description || 'No description added.'}</p>
            <dl className="ew-detail-list">
              <div>
                <dt>Reminder</dt>
                <dd>{detailEvent.reminder} (preview label only)</dd>
              </div>
              {detailEvent.subject && (
                <div>
                  <dt>Subject</dt>
                  <dd>{detailEvent.subject}</dd>
                </div>
              )}
              {detailEvent.studyGoal && (
                <div>
                  <dt>Study goal</dt>
                  <dd>{detailEvent.studyGoal}</dd>
                </div>
              )}
              <div>
                <dt>Associated task</dt>
                <dd>
                  {state.tasks.find((task) => task.id === detailEvent.associatedTaskId)?.title ??
                    'None'}
                </dd>
              </div>
              <div>
                <dt>Associated project</dt>
                <dd>
                  {state.projects.find((project) => project.id === detailEvent.associatedProjectId)
                    ?.title ?? 'None'}
                </dd>
              </div>
            </dl>
            <div className="ew-dialog-actions">
              <Button
                variant="secondary"
                onClick={() => {
                  openEditEvent(detailEvent);
                  setDetailEvent(null);
                }}
              >
                Edit event
              </Button>
              <Button
                onClick={() => {
                  updateEvent({ ...detailEvent, completed: !detailEvent.completed });
                  setDetailEvent({ ...detailEvent, completed: !detailEvent.completed });
                  announce(detailEvent.completed ? 'Event reopened.' : 'Event marked complete.');
                }}
              >
                {detailEvent.completed ? 'Reopen event' : 'Mark complete'}
              </Button>
            </div>
          </>
        )}
      </EduWorkspaceDialog>

      <EduWorkspaceConfirm
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this calendar event?"
        description={
          deleteTarget ? `"${deleteTarget.title}" will be removed from this browser preview.` : ''
        }
        confirmLabel="Delete event"
        onConfirm={() => {
          if (deleteTarget) {
            deleteEvent(deleteTarget.id);
            announce(`Deleted "${deleteTarget.title}" from the local calendar.`);
          }
        }}
      />
    </EduWorkspaceLayout>
  );
}
