'use client';

import { useState, useTransition } from 'react';
import type { z } from 'zod';
import { Button, Input, Select, Textarea } from '@edupilot/ui';
import { FormField, SavingButton } from '@/components/dashboard/primitives';

export interface EditorField {
  key: string;
  label: string;
  type?: 'text' | 'url' | 'textarea' | 'number' | 'date' | 'month' | 'select';
  options?: readonly string[];
  optional?: boolean;
  placeholder?: string;
}

/** A small validated local editor; no transport or persistence responsibility. */
export function EntityForm<T>({
  schema,
  initial,
  fields,
  onSave,
  onCancel,
  children,
}: {
  schema: z.ZodType<T>;
  initial: Record<string, string>;
  fields: EditorField[];
  onSave: (value: T) => void;
  onCancel: () => void;
  children?: React.ReactNode;
}) {
  const [values, setValues] = useState(initial),
    [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const result = schema.safeParse(values);
        if (!result.success) {
          setErrors(
            Object.fromEntries(
              result.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
            ),
          );
          const field = event.currentTarget.elements.namedItem(
            String(result.error.issues[0]?.path[0]),
          );
          if (field instanceof HTMLElement) field.focus();
          return;
        }
        setErrors({});
        startTransition(() => onSave(result.data));
      }}
    >
      <div className="d-form-grid">
        {fields.map((field) => {
          const id = `entry-${field.key}`;
          const props = {
            id,
            name: field.key,
            value: values[field.key] ?? '',
            required: !field.optional,
            'aria-invalid': !!errors[field.key],
            'aria-describedby': errors[field.key] ? `${id}-error` : undefined,
            onChange: (
              event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
            ) => {
              setValues((current) => ({ ...current, [field.key]: event.target.value }));
              setErrors((current) => ({ ...current, [field.key]: '' }));
            },
          };
          return (
            <div key={field.key} className={field.type === 'textarea' ? 'd-field-wide' : ''}>
              <FormField
                htmlFor={id}
                label={field.label}
                error={errors[field.key]}
                optional={field.optional}
              >
                {field.type === 'textarea' ? (
                  <Textarea {...props} maxLength={2000} rows={4} />
                ) : field.type === 'select' ? (
                  <Select {...props}>
                    {field.options?.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </Select>
                ) : (
                  <Input
                    {...props}
                    type={field.type ?? 'text'}
                    placeholder={field.placeholder}
                    maxLength={field.type === 'url' ? 2048 : 500}
                  />
                )}
              </FormField>
            </div>
          );
        })}
      </div>
      {children}
      <div className="d-modal-actions">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <SavingButton type="submit" saving={pending}>
          Save changes
        </SavingButton>
      </div>
    </form>
  );
}
