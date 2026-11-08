import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Providers } from '../components/providers';
import { ProfileForm } from '../features/profile/components/profile-form';
import { Dashboard } from '../features/dashboard/components/dashboard';
import { Conversation } from '../features/ai/components/conversation';
import { useWorkspace } from '../hooks/use-api';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
const fetchMock = vi.fn();
beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_APP_MODE', 'preview');
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  expect(fetchMock).not.toHaveBeenCalled();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function ResetControl() {
  const { resetPreview } = useWorkspace();
  return <button onClick={resetPreview}>Reset preview</button>;
}

describe('Frontend workspace interactions', () => {
  it('updates the local dashboard and resets both form state and query cache', async () => {
    render(
      <Providers>
        <ResetControl />
        <Dashboard />
        <ProfileForm />
      </Providers>,
    );
    await screen.findByRole('heading', { name: 'Welcome, Amina.' });
    fireEvent.change(await screen.findByLabelText('Full name'), {
      target: { value: 'Preview Student' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Profile updated in this preview only. Changes reset on reload.');
    await screen.findByRole('heading', { name: 'Welcome, Preview.' });
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Unsaved draft' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reset preview' }));
    await screen.findByRole('heading', { name: 'Welcome, Amina.' });
    await waitFor(() => expect(screen.getByLabelText('Full name')).toHaveValue('Amina Yusuf'));
    expect(
      screen.queryByText('Profile updated in this preview only. Changes reset on reload.'),
    ).not.toBeInTheDocument();
  });

  it('shows locally entered messages without presenting an assistant reply', async () => {
    render(
      <Providers>
        <Conversation agent="edututor" />
      </Providers>,
    );
    expect(
      screen.getByRole('heading', { name: 'What would you like to understand?' }),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Message EduTutor'), {
      target: { value: 'An example student question' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByText('Message added to this preview only. No AI response is generated.');
    await waitFor(() => expect(document.querySelectorAll('.message-user')).toHaveLength(1));
    expect(document.querySelectorAll('.message-assistant')).toHaveLength(0);
    expect(screen.getByLabelText('Message EduTutor')).toHaveValue('');
    expect(document.querySelector('.message-user')).toHaveTextContent(
      'An example student question',
    );
    fireEvent.click(screen.getByRole('button', { name: 'New conversation' }));
    expect(
      screen.getByRole('heading', { name: 'What would you like to understand?' }),
    ).toBeInTheDocument();
  });
});
