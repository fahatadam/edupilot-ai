import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileForm } from '../features/profile/components/profile-form';

const api = vi.hoisted(() => ({ profile: vi.fn(), catalogue: vi.fn(), saveProfile: vi.fn() }));
vi.mock('@/hooks/use-api', () => ({ useApi: () => api }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
const university = '10000000-0000-4000-8000-000000000001';
const programme = '10000000-0000-4000-8000-000000000002';

beforeEach(() => {
  vi.clearAllMocks();
  api.profile.mockResolvedValue({
    id: '20000000-0000-4000-8000-000000000001',
    full_name: 'Test Student',
    university_id: null,
    programme_id: null,
    study_level: null,
    career_goal: null,
    onboarding_completed: false,
  });
  api.catalogue.mockResolvedValue({
    universities: [{ id: university, name: 'Test university' }],
    programmes: [
      {
        id: programme,
        name: 'Test programme',
        university_id: university,
        department_id: '10000000-0000-4000-8000-000000000003',
      },
    ],
  });
});

function renderOnboarding() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ProfileForm onboarding />
    </QueryClientProvider>,
  );
}

describe('Student onboarding', () => {
  it('highlights missing academic fields and prevents an invalid API save', async () => {
    renderOnboarding();
    fireEvent.click(await screen.findByRole('button', { name: 'Save and continue' }));
    await waitFor(() =>
      expect(screen.getByLabelText('University')).toHaveAttribute('aria-invalid', 'true'),
    );
    expect(screen.getByLabelText('Academic programme')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Study level')).toHaveAttribute('aria-invalid', 'true');
    expect(api.saveProfile).not.toHaveBeenCalled();
  });

  it('clears the programme when the selected university changes', async () => {
    renderOnboarding();
    const select = await screen.findByLabelText('University');
    fireEvent.change(select, { target: { value: university } });
    fireEvent.change(screen.getByLabelText('Academic programme'), { target: { value: programme } });
    expect(screen.getByLabelText('Academic programme')).toHaveValue(programme);
    fireEvent.change(select, { target: { value: '' } });
    expect(screen.getByLabelText('Academic programme')).toHaveValue('');
    expect(screen.getByLabelText('Academic programme')).toBeDisabled();
  });
});
