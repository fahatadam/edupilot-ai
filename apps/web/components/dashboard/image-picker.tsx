'use client';
import { useId, useRef, useState } from 'react';
import { Camera, ImagePlus } from 'lucide-react';
import { Button } from '@edupilot/ui';
import { useDashboard } from './dashboard-provider';

export function ImagePicker({
  onChange,
  label = 'Choose profile picture',
  project = false,
}: {
  onChange: (url: string) => void;
  label?: string;
  project?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const errorId = useId();
  const { imagePreview } = useDashboard();
  return (
    <>
      <input
        type="file"
        hidden
        ref={input}
        tabIndex={-1}
        aria-label={label}
        accept="image/png,image/jpeg,image/webp"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) {
            const url = imagePreview(file);
            if (url) {
              setError('');
              onChange(url);
            } else {
              setError('Choose a PNG, JPEG or WebP image under 2 MB.');
            }
          }
          event.target.value = '';
        }}
      />
      <Button
        type="button"
        size="small"
        variant="secondary"
        aria-describedby={error ? errorId : undefined}
        onClick={() => input.current?.click()}
      >
        {project ? <ImagePlus size={14} /> : <Camera size={14} />}
        {label}
      </Button>
      {error && (
        <p className="d-field-error d-image-error" id={errorId} role="alert">
          {error}
        </p>
      )}
    </>
  );
}
