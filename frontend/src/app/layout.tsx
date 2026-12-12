import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'CampusCare — Unified Campus Case Management',
  description:
    'Centralized university support case-management platform for joined-up student support across campus departments.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
