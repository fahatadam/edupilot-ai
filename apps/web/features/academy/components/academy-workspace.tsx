'use client';

import { useMemo, useState } from 'react';
import {
  GraduationCap,
  Search,
  SlidersHorizontal,
  ArrowLeft,
  ArrowRight,
  X,
  BookOpen,
  CheckCircle2,
  Clock3,
} from 'lucide-react';
import { Button, Input, Select, Tabs, TabsContent, TabsList, TabsTrigger } from '@edupilot/ui';
import { useDashboard } from '@/components/dashboard/dashboard-provider';
import {
  PageHeader,
  Panel,
  Chip,
  SectionHeader,
  Empty,
  DemoLabel,
} from '@/components/dashboard/primitives';
import { CourseCard } from '@/components/dashboard/course-card';
import { mockCourses, courseCategories } from '@/data/mockCourses';
import { courseProgress } from '@/lib/dashboard/state';

export function AcademyWorkspace() {
  const { state } = useDashboard();
  const [search, setSearch] = useState(''),
    [category, setCategory] = useState('All categories'),
    [level, setLevel] = useState('All levels'),
    [sort, setSort] = useState('featured'),
    [tab, setTab] = useState('explore'),
    [page, setPage] = useState(1);
  const filtered = useMemo(
    () =>
      mockCourses
        .filter(
          (course) =>
            `${course.title} ${course.description} ${course.category}`
              .toLowerCase()
              .includes(search.toLowerCase()) &&
            (category === 'All categories' || course.category === category) &&
            (level === 'All levels' || course.difficulty === level) &&
            (tab !== 'learning' || state.enrollments.some((item) => item.courseId === course.id)),
        )
        .sort((a, b) =>
          sort === 'title'
            ? a.title.localeCompare(b.title)
            : sort === 'rating'
              ? b.sampleRating - a.sampleRating
              : Number(b.featured) - Number(a.featured),
        ),
    [search, category, level, sort, tab, state.enrollments],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 6));
  const enrolled = state.enrollments.length;
  const completed = state.enrollments.filter(
    (item) => courseProgress(item.courseId, state) === 100,
  ).length;
  const lessonsCompleted = state.enrollments.reduce(
    (total, item) => total + item.completedLessonIds.length,
    0,
  );
  function clear() {
    setSearch('');
    setCategory('All categories');
    setLevel('All levels');
    setSort('featured');
    setPage(1);
  }

  return (
    <div className="d-academy-page">
      <PageHeader
        eyebrow="LEARN IT. TRY IT. BUILD IT."
        title="Learning Academy"
        description="Practical skills for the things you want to build. Explore original sample lessons and shape your next learning step."
      >
        <Chip tone="neutral">Sample course catalogue</Chip>
      </PageHeader>
      <section className="d-academy-banner">
        <div>
          <span>
            <GraduationCap size={18} />
            MAKE ROOM FOR YOUR POTENTIAL
          </span>
          <h2>
            Small lessons.
            <br />
            Bigger possibilities.
          </h2>
          <p>
            From your first line of code to your next professional skill.
            <br />
            Find a learning path that moves you forward.
          </p>
          <button
            onClick={() => {
              setTab('explore');
              clear();
              document
                .getElementById('course-catalogue')
                ?.scrollIntoView({ block: 'start', behavior: 'auto' });
            }}
          >
            Explore the sample academy
            <ArrowRight size={14} />
          </button>
        </div>
        <div className="d-academy-banner-art" aria-hidden="true">
          <span className="d-academy-art-window">
            <i />
            <i />
            <i />
            <code>
              <b>const</b> future = <em>learn</em>();
              <br />
              <br />
              <span>build(future);</span>
            </code>
          </span>
          <span className="d-academy-art-badge">
            <CheckCircle2 size={18} />
            One lesson closer.
          </span>
        </div>
      </section>
      <div className="d-academy-stats">
        {[
          { icon: BookOpen, value: enrolled, title: 'Courses enrolled · sample' },
          { icon: CheckCircle2, value: lessonsCompleted, title: 'Lessons marked complete · local' },
          { icon: GraduationCap, value: completed, title: 'Courses completed · sample' },
          { icon: Clock3, value: mockCourses.length, title: 'Courses to explore · sample' },
        ].map((item) => (
          <div key={item.title}>
            <item.icon size={17} />
            <strong>{item.value}</strong>
            <span>{item.title}</span>
          </div>
        ))}
      </div>
      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value);
          setPage(1);
        }}
      >
        <TabsList className="tabs-list d-tabs">
          <TabsTrigger value="explore">Explore Courses</TabsTrigger>
          <TabsTrigger value="learning">My Learning ({enrolled})</TabsTrigger>
        </TabsList>
        <div id="course-catalogue" className="d-academy-filters">
          <div className="d-search-input">
            <Search size={17} />
            <Input
              aria-label="Search courses"
              placeholder="Search a skill, course or topic…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
            {search && (
              <button
                aria-label="Clear course search"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
              >
                <X size={15} />
              </button>
            )}
          </div>
          <div className="d-academy-filter-selects">
            <SlidersHorizontal size={15} />
            <Select
              aria-label="Filter by course level"
              value={level}
              onChange={(event) => {
                setLevel(event.target.value);
                setPage(1);
              }}
            >
              <option>All levels</option>
              <option>Beginner</option>
              <option>Intermediate</option>
              <option>Advanced</option>
            </Select>
            <Select
              aria-label="Sort courses"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value);
                setPage(1);
              }}
            >
              <option value="featured">Featured first</option>
              <option value="title">Title: A–Z</option>
              <option value="rating">Sample rating</option>
            </Select>
          </div>
        </div>
        <fieldset className="d-category-chips">
          <legend className="sr-only">Course categories</legend>
          {['All categories', ...courseCategories].map((item) => (
            <button
              key={item}
              aria-pressed={category === item}
              onClick={() => {
                setCategory(item);
                setPage(1);
              }}
            >
              {item}
            </button>
          ))}
        </fieldset>
        {['explore', 'learning'].map((value) => (
          <TabsContent key={value} value={value}>
            <SectionHeader
              title={
                value === 'learning' ? 'Your learning, in progress' : 'Find your next learning step'
              }
              description={`${filtered.length} sample ${filtered.length === 1 ? 'course' : 'courses'}${category !== 'All categories' ? ` in ${category}` : ''}`}
            />
            {filtered.length ? (
              <div className="d-course-grid">
                {filtered.slice((page - 1) * 6, page * 6).map((course) => (
                  <CourseCard course={course} key={course.id} />
                ))}
              </div>
            ) : (
              <Panel>
                <Empty
                  title={
                    value === 'learning' && !enrolled
                      ? 'Your next skill starts here'
                      : 'No matching courses'
                  }
                  description={
                    value === 'learning' && !enrolled
                      ? 'Choose a sample course to try enrolment and lesson progress.'
                      : 'Try a different topic, category or difficulty level.'
                  }
                >
                  <Button
                    variant="secondary"
                    onClick={() => {
                      clear();
                      if (!enrolled) setTab('explore');
                    }}
                  >
                    Reset filters
                  </Button>
                </Empty>
              </Panel>
            )}
          </TabsContent>
        ))}
        {pages > 1 && (
          <nav className="d-pagination" aria-label="Course pagination">
            <Button
              variant="secondary"
              size="small"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              <ArrowLeft size={13} />
              Previous
            </Button>
            <span>
              Page {page} of {pages}
            </span>
            <Button
              variant="secondary"
              size="small"
              disabled={page === pages}
              onClick={() => setPage(page + 1)}
            >
              Next
              <ArrowRight size={13} />
            </Button>
          </nav>
        )}
      </Tabs>
      <DemoLabel>
        Fictional instructors and ratings. Original sample lessons; no real enrolments or
        certificates.
      </DemoLabel>
    </div>
  );
}
