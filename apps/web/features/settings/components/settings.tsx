'use client';
import { useState } from 'react';
import { Card, Alert, Button, Tabs, TabsList, TabsTrigger, TabsContent, Label } from '@edupilot/ui';
import { PageHeading } from '@/components/page-heading';
import { frontendPreview } from '@/lib/app-mode';
export function Settings() {
  const preview = frontendPreview();
  const [status, setStatus] = useState(''),
    [pending, setPending] = useState(false);
  async function reset() {
    setPending(true);
    try {
      setStatus(
        preview
          ? 'You can preview password recovery. Account services and email delivery are disconnected.'
          : 'Use the password reset page to receive a secure reset link.',
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <PageHeading
        eyebrow="YOUR ACCOUNT, YOUR CONTROL"
        title="Settings."
        description="Manage account security and understand how your information is used."
      />
      <Tabs defaultValue="account">
        <TabsList>
          <TabsTrigger value="account">Account</TabsTrigger>
          <TabsTrigger value="privacy">Privacy</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
        </TabsList>
        <TabsContent value="account">
          <Card className="form-card">
            <h2>Account security</h2>
            <p>Keep your account secure with a strong password and a verified email address.</p>
            <Button asChild variant="secondary">
              <a href="/forgot-password">Reset password</a>
            </Button>
            <Button variant="ghost" disabled={pending} onClick={() => void reset()}>
              About password recovery
            </Button>
            {status && <Alert>{status}</Alert>}
            <h3>Account deletion</h3>
            <p>
              Self-service account deletion is coming soon. A verified support and deletion process
              will be available before the student pilot.
            </p>
          </Card>
        </TabsContent>
        <TabsContent value="privacy">
          <Card className="form-card">
            <h2>Your learning stays private.</h2>
            <p>
              {preview
                ? 'Example profile details, course selections, projects and messages stay in this preview. Reloading clears local changes.'
                : 'Your academic records, learning enrolments and AI conversations are accessible only to you. Institutional accounts do not have automatic access to private consultations.'}
            </p>
            <p>
              {preview
                ? 'Nothing is published, sent to a model provider or saved to a database. Use fictional details while reviewing the designs.'
                : 'Portfolio items remain private unless you explicitly publish them. AI messages are sent to the configured model provider to generate a response; avoid sharing sensitive personal information.'}
            </p>
            <Alert>
              AI guidance can make mistakes. Verify important information and choose carefully what
              you share.
            </Alert>
          </Card>
        </TabsContent>
        <TabsContent value="notifications">
          <Card className="form-card">
            <h2>Notification preferences</h2>
            <p>Notification delivery and preference management are coming soon.</p>
            <div className="field">
              <Label>
                <input type="checkbox" disabled /> Learning reminders (coming soon)
              </Label>
            </div>
            <div className="field">
              <Label>
                <input type="checkbox" disabled /> Opportunity updates (coming soon)
              </Label>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
