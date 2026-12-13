import type { Metadata } from 'next';
import { Instrument_Sans, Red_Hat_Text, Source_Code_Pro } from 'next/font/google';
import { AuthProvider } from '@/context/auth-context';
import './globals.css';

const redHatText = Red_Hat_Text({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-display',
});

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

const sourceCodePro = Source_Code_Pro({
  subsets: ['latin'],
  weight: ['500'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'CampusCare — Centralized Campus Support & Management',
  description:
    'Connect students, departments, coordinators, and administrators in one centralized portal.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${redHatText.variable} ${instrumentSans.variable} ${sourceCodePro.variable}`}
    >
      <body className="min-h-screen bg-background font-sans text-foreground">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
