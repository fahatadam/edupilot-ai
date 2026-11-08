'use client';
import { useFormContext } from 'react-hook-form';
import { Check, Plus } from 'lucide-react';
import { interestOptions, developmentGoals, type RegistrationInput } from '@edupilot/validators';
import { FormField, SelectField } from './form-controls';
import s from './auth.module.css';
export function InterestsGoalsStep({ disabled }: { disabled: boolean }) {
  const {
    register,
    watch,
    formState: { errors },
  } = useFormContext<RegistrationInput>();
  const interests = watch('interests') ?? [];
  return (
    <>
      <fieldset className={s.selectionGroup} aria-describedby="interests-hint interests-error">
        <legend>
          Areas of interest <span className={s.optional}>(optional)</span>
        </legend>
        <p id="interests-hint">Choose what sparks your curiosity. You can select more than one.</p>
        <div className={s.chips}>
          {interestOptions.map((interest) => {
            const Icon = interests.includes(interest) ? Check : Plus;
            return (
              <label key={interest} className={s.chip}>
                <input
                  type="checkbox"
                  value={interest}
                  {...register('interests')}
                  disabled={disabled}
                />
                <Icon size={13} aria-hidden="true" />
                {interest}
              </label>
            );
          })}
        </div>
        <span id="interests-error" className={s.fieldError} aria-live="polite">
          {errors.interests?.message}
        </span>
      </fieldset>
      {interests.includes('Other') && (
        <FormField
          id="other-interest"
          label="Your other area of interest"
          field={register('otherInterest')}
          error={errors.otherInterest?.message}
          maxLength={100}
          placeholder="What else interests you?"
          disabled={disabled}
        />
      )}
      <fieldset className={s.selectionGroup} aria-describedby="goals-hint goals-error">
        <legend>
          Development goals <span className={s.optional}>(optional)</span>
        </legend>
        <p id="goals-hint">Where would you like your journey to take you?</p>
        <div className={s.goalGrid}>
          {developmentGoals.map((goal) => (
            <label key={goal} className={s.goalOption}>
              <input type="checkbox" value={goal} {...register('goals')} disabled={disabled} />
              {goal}
            </label>
          ))}
        </div>
        <span id="goals-error" className={s.fieldError} aria-live="polite">
          {errors.goals?.message}
        </span>
      </fieldset>
      <div className={s.grid}>
        <SelectField
          id="skill-level"
          label="Current skill level"
          field={register('skillLevel')}
          error={errors.skillLevel?.message}
          optional
          disabled={disabled}
        >
          <option value="">Select or decide later</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </SelectField>
        <SelectField
          id="learning-style"
          label="Preferred learning style"
          field={register('learningStyle')}
          error={errors.learningStyle?.message}
          optional
          disabled={disabled}
        >
          <option value="">Select or decide later</option>
          <option value="reading">Reading and written explanations</option>
          <option value="video">Video lessons</option>
          <option value="projects">Practical projects</option>
          <option value="exercises">Interactive exercises</option>
          <option value="combination">A combination of learning methods</option>
        </SelectField>
      </div>
      <p className={s.hint}>
        These preferences can support future personalisation. You can skip them and continue.
      </p>
    </>
  );
}
