import type { Metadata } from 'next';
import './globals.css';
import localFont from 'next/font/local';
const inter = localFont({
  src: '../public/fonts/InterVariable.woff2',
  weight: '100 900',
  display: 'swap',
  variable: '--font-inter',
});
export const metadata: Metadata = {
  title: { default: 'EduPilot AI | Learn Smarter', template: '%s | EduPilot AI' },
  description:
    'Academic support, practical skills and career development for Nigerian university students.',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
