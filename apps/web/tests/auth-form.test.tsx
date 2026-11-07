import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { AuthForm } from '../features/auth/components/auth-form';
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
describe('Authentication forms', () => {
  it('clearly disables unconfigured authentication', () => {
    render(<AuthForm mode="login" configured={false} />);
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled();
    expect(screen.getByText(/once authentication is configured/)).toBeInTheDocument();
  });
  it('validates email before attempting login', async () => {
    render(<AuthForm mode="login" configured />);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'invalid' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Email address')).toHaveAttribute('aria-invalid', 'true'),
    );
  });
});
