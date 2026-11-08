import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { RegisterForm } from '../features/auth/components/register-form';
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
afterEach(() => vi.unstubAllGlobals());
const change = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label, { selector: 'input,select' }), {
    target: { value },
  });
async function personalStep() {
  change(/^First name/, 'Amina');
  change(/^Last name/, 'Yusuf');
  change(/^Email address/, 'amina@example.test');
  change(/^Phone number/, '+2348012345678');
  change(/^Password\b/, 'FixtureStrong1!');
  change(/^Confirm password/, 'FixtureStrong1!');
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('heading', { name: 'Academic information' });
}
async function academicStep(custom = false) {
  change(/^Country/, 'Japan');
  change(/^University or institution/, 'A student-entered university');
  change(/^Faculty/, 'Science');
  change(/^Department or course/, 'Environmental Studies');
  change(/^Degree\/programme/, custom ? 'Other' : "Bachelor's Degree");
  change(/^Current academic level/, custom ? 'Other' : '200');
  change(/^Expected graduation year/, String(new Date().getUTCFullYear() + 3));
  if (custom) {
    change(/^Your degree\/programme/, 'Professional Certificate');
    change(/^Your academic level/, 'Year seven');
  }
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('heading', { name: 'Interests & development goals' });
}
async function preferencesStep() {
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('heading', { name: 'Your account, your preferences' });
}
function agreements() {
  fireEvent.click(screen.getByRole('checkbox', { name: 'I agree to the Terms of Service' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'I have read the Privacy Policy' }));
}
describe('Four-step student registration', () => {
  it('completes the frontend preview, enforces agreements and clears credentials without service calls', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    render(<RegisterForm configured={false} preview />);
    await personalStep();
    await academicStep(true);
    await preferencesStep();
    fireEvent.click(screen.getByRole('button', { name: 'Create My Account' }));
    await screen.findByText('Read and accept the Terms of Service.');
    agreements();
    fireEvent.click(screen.getByRole('button', { name: 'Create My Account' }));
    await screen.findByText('Registration preview complete');
    expect(screen.getByText(/No account has been created/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resend available in/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Change email address' }));
    await screen.findByRole('heading', { name: 'Personal information' });
    expect(screen.getByLabelText(/^First name/)).toHaveValue('Amina');
    expect(screen.getByLabelText(/^Password\b/, { selector: 'input' })).toHaveValue('');
    expect(screen.getByLabelText(/^Confirm password/)).toHaveValue('');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('allows exploration while keeping unconfigured account creation honest', async () => {
    render(<RegisterForm configured={false} />);
    expect(screen.getByRole('status')).toHaveTextContent('once authentication');
    await personalStep();
    await academicStep();
    await preferencesStep();
    expect(screen.getByRole('button', { name: 'Create My Account' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Google/ })).not.toBeInTheDocument();
  });
  it('validates required information before advancing or contacting authentication', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    render(<RegisterForm configured />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByText('Enter your first name.');
    expect(screen.getByLabelText(/^First name/)).toHaveAttribute('aria-invalid', 'true');
    await waitFor(() => expect(screen.getByLabelText(/^First name/)).toHaveFocus());
    expect(screen.getByRole('heading', { name: 'Personal information' })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('preserves information, custom academic fields and multiple selections when navigating back', async () => {
    render(<RegisterForm configured />);
    await personalStep();
    await academicStep(true);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Artificial Intelligence' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Data Science' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Build real-world projects' }));
    await preferencesStep();
    expect(screen.getByRole('radio', { name: 'Decide later' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /optional product updates/ })).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('checkbox', { name: 'Artificial Intelligence' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Data Science' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Build real-world projects' })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText(/^Your degree\/programme/)).toHaveValue(
      'Professional Certificate',
    );
    expect(screen.getByLabelText(/^Your academic level/)).toHaveValue('Year seven');
    expect(screen.getByLabelText(/^University or institution/)).toHaveValue(
      'A student-entered university',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText(/^First name/)).toHaveValue('Amina');
    expect(screen.getByLabelText(/^Password\b/, { selector: 'input' })).toHaveValue(
      'FixtureStrong1!',
    );
  });
  it('shows live password rules, mismatch errors and independent visibility controls', async () => {
    render(<RegisterForm configured />);
    change(/^Password\b/, 'Strong1!');
    expect(screen.getByRole('progressbar', { name: 'Password strength' })).toHaveAttribute(
      'aria-valuenow',
      '5',
    );
    change(/^Confirm password/, 'Different1!');
    fireEvent.blur(screen.getByLabelText(/^Confirm password/));
    await screen.findByText('Your passwords do not match.');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText(/^Password\b/, { selector: 'input' })).toHaveAttribute(
      'type',
      'text',
    );
    expect(screen.getByLabelText(/^Confirm password/)).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show confirm password' }));
    expect(screen.getByLabelText(/^Confirm password/)).toHaveAttribute('type', 'text');
    change(/^Password\b/, 'Different1!');
    await waitFor(() =>
      expect(screen.queryByText('Your passwords do not match.')).not.toBeInTheDocument(),
    );
  });
  it('requires Other entries and agreements before accepting registration', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({
        message: 'Registration request accepted.',
        redirect: '/verify-email',
        retryAfterSeconds: 60,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<RegisterForm configured />);
    await personalStep();
    await academicStep();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Other' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByText('Tell us your other area of interest (at least 2 characters).');
    await waitFor(() =>
      expect(screen.getByLabelText(/^Your other area of interest/)).toHaveFocus(),
    );
    change(/^Your other area of interest/, 'Robotics');
    await preferencesStep();
    fireEvent.click(screen.getByRole('button', { name: 'Create My Account' }));
    await screen.findByText('Read and accept the Terms of Service.');
    await waitFor(() =>
      expect(
        screen.getByRole('checkbox', { name: 'I agree to the Terms of Service' }),
      ).toHaveFocus(),
    );
    expect(fetchMock).not.toHaveBeenCalled();
    agreements();
    fireEvent.click(screen.getByRole('button', { name: 'Create My Account' }));
    await screen.findByText('Registration received');
    expect(screen.getByRole('heading', { name: 'Verify Your Email Address' })).toBeInTheDocument();
    expect(screen.queryByText('Your Email Is Verified')).not.toBeInTheDocument();
    const payload = JSON.parse(fetchMock.mock.calls[0]![1].body);
    expect(payload.otherInterest).toBe('Robotics');
    expect(payload.marketingConsent).toBe(false);
    expect(payload.portfolioPreference).toBe('later');
  });
  it('locks concurrent submissions and clears passwords before changing email', async () => {
    let finish!: (value: Response) => void;
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            finish = resolve;
          }),
      )
      .mockResolvedValue(
        Response.json({ message: 'Return to registration.', redirect: '/register' }),
      );
    vi.stubGlobal('fetch', fetchMock);
    render(<RegisterForm configured />);
    await personalStep();
    await academicStep();
    await preferencesStep();
    agreements();
    const finalForm = screen.getByRole('button', { name: 'Create My Account' }).closest('form')!;
    fireEvent.submit(finalForm);
    fireEvent.submit(finalForm);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: 'Creating your account…' })).toBeDisabled();
    finish(
      Response.json({
        message: 'Registration received.',
        redirect: '/verify-email',
        retryAfterSeconds: 60,
      }),
    );
    await screen.findByText('Registration received');
    fireEvent.click(screen.getByRole('button', { name: 'Change email address' }));
    await screen.findByRole('heading', { name: 'Personal information' });
    expect(screen.getByLabelText(/^First name/)).toHaveValue('Amina');
    expect(screen.getByLabelText(/^Password\b/, { selector: 'input' })).toHaveValue('');
    expect(screen.getByLabelText(/^Confirm password/)).toHaveValue('');
  });
  it('retains the final step after a provider failure and allows a retry', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json(
          {
            error: {
              code: 'AUTH_UNAVAILABLE',
              message: 'Registration could not be completed.',
              requestId: '20000000-0000-4000-8000-000000000001',
            },
          },
          { status: 503 },
        ),
      ),
    );
    render(<RegisterForm configured />);
    await personalStep();
    await academicStep();
    await preferencesStep();
    agreements();
    fireEvent.click(screen.getByRole('button', { name: 'Create My Account' }));
    await screen.findByRole('alert');
    expect(screen.getByRole('button', { name: 'Create My Account' })).toBeEnabled();
    expect(
      screen.getByRole('heading', { name: 'Your account, your preferences' }),
    ).toBeInTheDocument();
  });
});
