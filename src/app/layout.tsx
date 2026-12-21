import type { Metadata, Viewport } from 'next';
import './fonts.css';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'PYRON', template: '%s · PYRON' },
  description: 'PYRON – Fire Safety Management & Simulation Platform',
  icons: { icon: '/brand/favicon.svg' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#F5F5F7' };

// Nastaví téma před vykreslením (bez probliknutí). Hodnota je jen 'light' | 'dark' | systém.
const themeScript = `try{var t=localStorage.getItem('pyron.theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}</body>
    </html>
  );
}
