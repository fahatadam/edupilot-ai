'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Sun, Moon, Monitor, Check, Settings2 } from 'lucide-react';
import { Button, Input, Select, Tabs, TabsContent, TabsList, TabsTrigger } from '@edupilot/ui';
import { useDashboard } from '@/components/dashboard/dashboard-provider';
import {
  Chip,
  DemoLabel,
  FormField,
  PageHeader,
  Panel,
  SavingButton,
  SectionHeader,
  Toggle,
} from '@/components/dashboard/primitives';
import type { ThemePreference } from '@/types/dashboard';

const timeZones = [
  'Africa/Lagos',
  'Africa/Nairobi',
  'Europe/London',
  'America/New_York',
  'Asia/Kolkata',
  'Australia/Sydney',
];
const preferencesSchema = z.object({
  displayName: z.string().trim().max(80),
  language: z.enum(['English', 'Hausa', 'French']),
  timeZone: z.enum(timeZones),
  dateFormat: z.enum(['long', 'day-first', 'month-first']),
});
type PreferencesForm = z.infer<typeof preferencesSchema>;

export function StudentSettings() {
  const { state, updatePreferences, updatePortfolio, toast } = useDashboard();
  const { preferences } = state;
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PreferencesForm>({
    resolver: zodResolver(preferencesSchema),
    defaultValues: preferences,
  });
  function theme(value: ThemePreference) {
    updatePreferences({ ...preferences, theme: value });
    toast(`Appearance set to ${value} in this preview.`);
  }
  return (
    <div className="d-settings-page">
      <PageHeader
        eyebrow="MAKE THIS SPACE YOURS"
        title="Settings"
        description="A few thoughtful preferences for the way you learn, build and explore."
      >
        <Chip tone="neutral">
          <Settings2 size={12} />
          Local preferences
        </Chip>
      </PageHeader>
      <Tabs defaultValue="account">
        <TabsList className="tabs-list d-tabs">
          <TabsTrigger value="account">Account Preferences</TabsTrigger>
          <TabsTrigger value="appearance">Appearance</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="privacy">Privacy</TabsTrigger>
        </TabsList>
        <TabsContent value="account">
          <Panel>
            <SectionHeader
              title="Your workspace preferences"
              description="Choose how your student workspace feels."
            />
            <form
              noValidate
              onSubmit={handleSubmit((values) => {
                updatePreferences({ ...preferences, ...values });
                toast('Account preferences saved locally.');
              })}
            >
              <div className="d-form-grid">
                <FormField
                  label="Display name"
                  htmlFor="settings-name"
                  optional
                  error={errors.displayName?.message}
                >
                  <Input
                    id="settings-name"
                    maxLength={80}
                    placeholder={state.student.firstName}
                    {...register('displayName')}
                  />
                </FormField>
                <FormField label="Language preference" htmlFor="settings-language">
                  <Select id="settings-language" {...register('language')}>
                    <option>English</option>
                    <option>Hausa</option>
                    <option>French</option>
                  </Select>
                </FormField>
                <FormField
                  label="Time zone"
                  htmlFor="settings-timezone"
                  error={errors.timeZone?.message}
                >
                  <Select id="settings-timezone" {...register('timeZone')}>
                    {timeZones.map((zone) => (
                      <option key={zone}>{zone}</option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Date format" htmlFor="settings-date">
                  <Select id="settings-date" {...register('dateFormat')}>
                    <option value="long">8 November 2026</option>
                    <option value="day-first">08/11/2026</option>
                    <option value="month-first">11/08/2026</option>
                  </Select>
                </FormField>
              </div>
              <p className="d-settings-note">
                The sample interface is in English. Translated content is coming soon.
              </p>
              <div className="d-settings-actions">
                <Button type="button" variant="secondary" onClick={() => reset(preferences)}>
                  Cancel
                </Button>
                <SavingButton type="submit" saving={isSubmitting}>
                  Save Changes
                </SavingButton>
              </div>
            </form>
          </Panel>
        </TabsContent>
        <TabsContent value="appearance">
          <Panel>
            <SectionHeader
              title="A view that works for you"
              description="Choose a light workspace, a darker canvas or your device preference."
            />
            <fieldset className="d-theme-options">
              <legend className="sr-only">Workspace theme</legend>
              {(
                [
                  { value: 'light', label: 'Light theme', icon: Sun },
                  { value: 'dark', label: 'Dark theme', icon: Moon },
                  { value: 'system', label: 'System preference', icon: Monitor },
                ] as const
              ).map((item) => (
                <label
                  className={preferences.theme === item.value ? 'd-theme-selected' : ''}
                  key={item.value}
                >
                  <input
                    type="radio"
                    name="workspace-theme"
                    value={item.value}
                    checked={preferences.theme === item.value}
                    onChange={() => theme(item.value)}
                  />
                  <span
                    className={`d-theme-preview d-theme-preview-${item.value}`}
                    aria-hidden="true"
                  >
                    <i />
                    <span>
                      <b />
                      <b />
                      <b />
                    </span>
                  </span>
                  <span>
                    <item.icon size={15} />
                    <strong>{item.label}</strong>
                    {preferences.theme === item.value && <Check size={14} />}
                  </span>
                </label>
              ))}
            </fieldset>
            <DemoLabel>Theme applies immediately and stays in this preview until reload.</DemoLabel>
          </Panel>
        </TabsContent>
        <TabsContent value="notifications">
          <Panel>
            <SectionHeader
              title="Choose what keeps you in the loop"
              description="Explore notification preferences. This preview does not deliver notifications."
            />
            {[
              {
                key: 'learning' as const,
                title: 'Learning notifications',
                text: 'Gentle reminders to keep your learning momentum.',
              },
              {
                key: 'mentor' as const,
                title: 'Mentor reminders',
                text: 'Prompts to revisit your goals and next steps.',
              },
              {
                key: 'courses' as const,
                title: 'Course updates',
                text: 'Updates about the courses you choose to explore.',
              },
              {
                key: 'product' as const,
                title: 'Product announcements',
                text: 'Optional news about EduPilot AI. Unchecked by default.',
              },
            ].map((item) => (
              <Toggle
                key={item.key}
                label={item.title}
                description={item.text}
                checked={preferences.notifications[item.key]}
                onChange={(checked) => {
                  updatePreferences({
                    ...preferences,
                    notifications: { ...preferences.notifications, [item.key]: checked },
                  });
                  toast('Notification preference updated locally.');
                }}
              />
            ))}
            <DemoLabel>Local preferences only. No announcements or emails are sent.</DemoLabel>
          </Panel>
        </TabsContent>
        <TabsContent value="privacy">
          <Panel>
            <SectionHeader
              title="Share on your own terms"
              description="Explore how your future public presence could work."
            />
            <Toggle
              label="Public portfolio"
              description="Show the public portfolio layout in this demonstration."
              checked={state.portfolio.visibility === 'public'}
              onChange={(checked) =>
                updatePortfolio({ ...state.portfolio, visibility: checked ? 'public' : 'private' })
              }
            />
            <Toggle
              label="Profile discoverability"
              description="Preview a preference for future student and talent discovery."
              checked={preferences.discoverable}
              onChange={(checked) => {
                updatePreferences({ ...preferences, discoverable: checked });
                toast('Discoverability preference updated locally.');
              }}
            />
            <div className="d-privacy-note">
              <strong>Your choices are local to this preview.</strong>
              <p>
                Nothing is published or discoverable. Privacy enforcement will be added in a later
                development phase.
              </p>
            </div>
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
