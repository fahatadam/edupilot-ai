import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import {
  Button,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  Progress,
} from '@edupilot/ui';
describe('Accessible shared controls', () => {
  it('exposes progress to assistive technology', () => {
    render(<Progress value={40} label="Learning progress" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40');
  });
  it('prevents disabled actions', () => {
    render(<Button disabled>Send</Button>);
    expect(screen.getByRole('button')).toBeDisabled();
  });
  it('opens a labelled dialog and supports dismissal', () => {
    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Add project</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Add a portfolio project</DialogTitle>
          <DialogDescription>Choose project visibility.</DialogDescription>
        </DialogContent>
      </Dialog>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add project' }));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Add a portfolio project');
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
