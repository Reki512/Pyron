import type { Metadata, Viewport } from 'next';
import './fonts.css';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'PYRON', template: '%s · PYRON' },
  description: 'PYRON – Fire Safety Management & Simulation Platform',
  icons: { icon: '/brand/favicon.svg' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#F8F4F1' };


export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs">
      <body>{children}</body>
    </html>
  );
}
