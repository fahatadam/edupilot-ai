'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { profileSchema, onboardingSchema } from '@edupilot/validators';
import { Card, Button, Input, Label, Select, Textarea, Alert } from '@edupilot/ui';
import { PageHeading } from '@/components/page-heading';
import { LoadingState, ErrorState } from '@/components/query-state';
import { useApi } from '@/hooks/use-api';
import { frontendPreview } from '@/lib/app-mode';
export function ProfileForm({ onboarding = false }: { onboarding?: boolean }) {
  const preview = frontendPreview();
  const api = useApi(),
    client = useQueryClient(),
    router = useRouter();
  const [status, setStatus] = useState<{ error?: string; success?: string }>({});
  const profile = useQuery({ queryKey: ['profile'], queryFn: api.profile });
  const catalogue = useQuery({ queryKey: ['catalogue'], queryFn: api.catalogue });
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(
      onboarding || profile.data?.onboarding_completed ? onboardingSchema : profileSchema,
    ),
    defaultValues: {
      full_name: '',
      university_id: null,
      programme_id: null,
      study_level: null,
      career_goal: null,
    },
  });
  useEffect(() => {
    if (profile.data) {
      const { full_name, university_id, programme_id, study_level, career_goal } = profile.data;
      reset({ full_name, university_id, programme_id, study_level, career_goal });
    }
  }, [profile.data, reset]);
  const university = watch('university_id');
  const universityField = register('university_id', { setValueAs: (v) => v || null });
  const submit = handleSubmit(async (data) => {
    setStatus({});
    try {
      await api.saveProfile(data, onboarding);
      await client.invalidateQueries({ queryKey: ['profile'] });
      await client.invalidateQueries({ queryKey: ['dashboard'] });
      setStatus({
        success: preview
          ? 'Profile updated in this preview only. Changes reset on reload.'
          : 'Your profile has been saved.',
      });
      if (onboarding) router.push('/dashboard');
    } catch (error) {
      setStatus({ error: error instanceof Error ? error.message : 'Unable to save your profile.' });
    }
  });
  if (profile.isPending || catalogue.isPending) return <LoadingState />;
  if (profile.isError || catalogue.isError)
    return (
      <ErrorState
        error={profile.error ?? catalogue.error}
        retry={() => {
          void profile.refetch();
          void catalogue.refetch();
        }}
      />
    );
  return (
    <>
      <PageHeading
        eyebrow={onboarding ? 'LET’S GET TO KNOW YOU' : 'YOUR ACADEMIC IDENTITY'}
        title={onboarding ? 'Make yourself at home.' : 'My profile.'}
        description={
          preview
            ? 'Explore an example student profile. Edits stay in memory for this preview.'
            : 'Your details help connect your studies with your goals. These records are private.'
        }
      />
      <Card className="form-card">
        <form onSubmit={submit} noValidate>
          <div className="field">
            <Label htmlFor="full_name">Full name</Label>
            <Input id="full_name" {...register('full_name')} aria-invalid={!!errors.full_name} />
            {errors.full_name && <span className="field-error">{errors.full_name.message}</span>}
          </div>
          <div className="form-grid">
            <div className="field">
              <Label htmlFor="university_id">University</Label>
              <Select
                id="university_id"
                {...universityField}
                aria-invalid={!!errors.university_id}
                onChange={(e) => {
                  void universityField.onChange(e);
                  setValue('programme_id', null, { shouldValidate: true });
                }}
              >
                <option value="">Select university</option>
                {catalogue.data.universities.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Select>
              {errors.university_id && (
                <span className="field-error">{errors.university_id.message}</span>
              )}
            </div>
            <div className="field">
              <Label htmlFor="programme_id">Academic programme</Label>
              <Select
                id="programme_id"
                {...register('programme_id', { setValueAs: (v) => v || null })}
                aria-invalid={!!errors.programme_id}
                disabled={!university}
              >
                <option value="">Select programme</option>
                {catalogue.data.programmes
                  .filter((p) => p.university_id === university)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </Select>
              {errors.programme_id && (
                <span className="field-error">{errors.programme_id.message}</span>
              )}
            </div>
          </div>
          <div className="field">
            <Label htmlFor="study_level">Study level</Label>
            <Select
              id="study_level"
              {...register('study_level', { setValueAs: (v) => (v ? Number(v) : null) })}
              aria-invalid={!!errors.study_level}
            >
              <option value="">Select level</option>
              {[100, 200, 300, 400, 500, 600].map((level) => (
                <option key={level} value={level}>
                  {level} level
                </option>
              ))}
            </Select>
            {errors.study_level && (
              <span className="field-error">{errors.study_level.message}</span>
            )}
          </div>
          <div className="field">
            <Label htmlFor="career_goal">What would you like to work towards?</Label>
            <Textarea
              id="career_goal"
              placeholder="Describe a career or academic goal…"
              {...register('career_goal', { setValueAs: (v) => v || null })}
            />
          </div>
          {Object.keys(errors).length > 0 && (
            <Alert variant="error">Check the highlighted fields before continuing.</Alert>
          )}
          {status.error && <Alert variant="error">{status.error}</Alert>}
          {status.success && <Alert variant="success">{status.success}</Alert>}
          <Button disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : onboarding ? 'Save and continue' : 'Save changes'}
          </Button>
        </form>
      </Card>
    </>
  );
}
