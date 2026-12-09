import type { Metadata } from 'next';
import { IBM_Plex_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import '../styles/_root.css';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-ibm-plex-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'BriefReady — Client Brief Workspace',
  description:
    'Turn a messy English or Hinglish client chat into a clear, quote-ready project brief with exact client quotes, decision checklists, and WhatsApp or email follow-ups.',
  openGraph: {
    title: 'BriefReady — Client Brief Workspace',
    description:
      'Separate confirmed client facts from vague wording and missing decisions before you quote.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${ibmPlexMono.variable}`}
    >
      <body className="bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9] antialiased selection:bg-blue-600/15 dark:selection:bg-blue-500/30 selection:text-blue-950 dark:selection:text-blue-100">
        {children}
      </body>
    </html>
  );
}
