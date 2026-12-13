import type { Metadata } from 'next';
import { IBM_Plex_Mono, Newsreader, Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import '../styles/_root.css';
import './globals.css';

const headingFont = Newsreader({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-heading',
});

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

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('briefready_theme');if(t==='dark'||(!t&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${ibmPlexMono.variable} ${headingFont.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="bg-[#F8FAFC] dark:bg-[#09090B] text-[#0F172A] dark:text-[#F4F4F6] antialiased selection:bg-blue-600/15 dark:selection:bg-blue-500/30 selection:text-blue-950 dark:selection:text-blue-100">
        {children}
      </body>
    </html>
  );
}
