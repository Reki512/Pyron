'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
export function SettingsNav({ items }: { items: { href: string; label: string }[] }) {
  const p = usePathname();
  return <nav className="tabs" aria-label="Nastavení">{items.map((i) => <Link key={i.href} href={i.href} className={p === i.href ? 'on' : ''} aria-current={p === i.href ? 'page' : undefined}>{i.label}</Link>)}</nav>;
}
