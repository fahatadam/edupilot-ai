import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: { default: 'EduPilot AI | Learn Smarter', template: '%s | EduPilot AI' },
  description:
    'Academic support, practical skills and career development for Nigerian university students.',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
