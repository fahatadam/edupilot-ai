# Database design

Supabase Auth is the identity authority. No application table stores passwords. UUID foreign keys connect Auth identities to private student records. Migrations are applied in schema → policies → functions order.

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : identifies
  PROFILES ||--|| STUDENT_PROFILES : describes
  UNIVERSITIES ||--o{ DEPARTMENTS : contains
  DEPARTMENTS ||--o{ ACADEMIC_PROGRAMMES : offers
  ACADEMIC_PROGRAMMES ||--o{ STUDENT_PROFILES : studies
  PROFILES ||--o{ STUDENT_INTERESTS : owns
  PROFILES ||--o{ STUDENT_SKILLS : owns
  LEARNING_COURSES ||--o{ COURSE_MODULES : contains
  COURSE_MODULES ||--o{ COURSE_LESSONS : contains
  PROFILES ||--o{ COURSE_ENROLLMENTS : owns
  LEARNING_COURSES ||--o{ COURSE_ENROLLMENTS : enrolled
  PROFILES ||--o{ STUDENT_PROJECTS : owns
  STUDENT_PROJECTS o|--o{ PORTFOLIO_ITEMS : presents
  PROFILES ||--o{ PORTFOLIO_ITEMS : publishes
  PROFILES ||--o{ AI_CONVERSATIONS : owns
  AI_CONVERSATIONS ||--o{ AI_MESSAGES : contains
```

## Entities and constraints

| Entity                             | Responsibility / key constraints                                                                         |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------- |
| profiles                           | Auth user UUID primary key, bounded full name, signup trigger                                            |
| student_profiles                   | One row per student, programme/university consistency, onboarding requires academic details              |
| universities                       | Unique abbreviation                                                                                      |
| departments                        | Unique name per university and composite university identity                                             |
| academic_programmes                | Unique name per department; composite FK prevents mismatched university                                  |
| student_interests / student_skills | Unique name per student, bounded strings, defined skill proficiency                                      |
| learning_courses                   | Unique slug, controlled skill level, unpublished by default                                              |
| course_modules / course_lessons    | Ordered unique positions per parent                                                                      |
| course_enrollments                 | Unique student/course pair; published courses only                                                       |
| student_projects                   | Student ownership and controlled project status                                                          |
| portfolio_items                    | Private by default; explicit public visibility; optional project belongs to same student                 |
| ai_conversations                   | Authenticated student owner and registered agent type                                                    |
| ai_messages                        | Ordered unique sequence per conversation; valid roles; assistant output requires provider/model metadata |

All entities have created/updated timestamps. Triggers update timestamps. Foreign keys restrict destructive catalogue changes and cascade identity deletion to private records. Indexes cover ownership, catalogue joins, ordered content and conversation retrieval.

## RLS and privileges

All eighteen MVP tables enable RLS. Students read only their private profiles, academic records, learning enrolments and conversations. Interest/skill/project/portfolio owner policies check both existing and new row ownership. Published courses and their content are readable to authenticated users; unpublished content is hidden.

Forward migration `202611080001_registration_profiles.sql` adds `student_registration_profiles` (names, phone, unrestricted academic text, optional learning preferences and portfolio preference), `student_development_goals` (related student goals) and `student_consents` (policy version, server-stamped mandatory acceptance and optional marketing). Interests reuse `student_interests`; no claimed skill achievements are generated. Consent timestamps/versions and row ownership cannot be rewritten by student grants. Students may update their own optional marketing choice. All three relations cascade account deletion and retain owner RLS; anonymous users receive no grants.

The bootstrap trigger validates one-time non-credential registration metadata, stores these rows atomically and removes the registration object from Auth metadata. New email-provider identities cannot omit registration details. Legacy rows are not backfilled with invented data. Custom institutions/programmes do not create public catalogue records, and registration does not claim catalogue-based onboarding completion. A public portfolio preference alone never publishes an item or private profile. Execute the 25-case `supabase/tests/registration.test.sql` suite along with the existing RLS tests before release.

Portfolio items marked public are readable anonymously. Public visibility does not expose private profile tables. Other students cannot change ownership or edit public items belonging to someone else.

AI tables are read-only to students. The backend's separate server credential invokes `append_ai_turn`, which checks the supplied authenticated owner/agent against the conversation, locks it, and stores the user/assistant pair atomically. The RPC is not executable by anon/authenticated roles.

There is no institutional exception to private consultation policies. Trusted application roles live in Auth `app_metadata`, never user-editable metadata.

## Functions and storage

`save_student_profile` updates both profile tables in one transaction under the caller's RLS context. `enroll_course` is idempotent and checks publication. `append_ai_turn` is restricted to the service role.

`student_dashboard_counts` computes exact owner-filtered counts under RLS, independent of REST row limits.

The private `student-materials` bucket caps accepted formats and size. Owner-folder read policies exist, but uploads remain closed until validated ingestion, signature inspection and scanning are implemented. No document embedding table or vector extension is created before retrieval has a real workflow.

The seed contains FUD and clearly labelled pilot catalogue entries awaiting institutional approval. It does not invent students, grades, completed courses or AI conversations. Replace pilot department/programme entries before launch.

Run pgTAP tests through `supabase test db`; static inspection alone does not verify RLS behavior.
