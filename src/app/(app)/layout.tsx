import { cookies } from 'next/headers';
import { AppShell, type NavItem } from '@/components/shell';
import { Toaster } from '@/components/toaster';
import { getOrgCtx } from '@/lib/org';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getOrgCtx();
  const flashRaw = (await cookies()).get('pyron_flash')?.value;
  const flash = flashRaw ? decodeURIComponent(flashRaw) : null;
  // Navigace zobrazuje jen implementované moduly, ke kterým má uživatel oprávnění.
  const nav: NavItem[] = [
    { href: '/prehled', label: 'Dashboard', icon: 'dashboard', group: 'Přehled' },
    ...(ctx.can('objects.read') ? [{ href: '/objekty', label: 'Objekty', icon: 'objects', group: 'Přehled' }] : []),
    ...(ctx.can('simulations.read') ? [{ href: '/studio/evakuace', label: 'Evacuation Simulation', icon: 'evac', group: 'Studio' }] : []),
    ...(ctx.can('documents.read') ? [{ href: '/dokumenty', label: 'Dokumentové centrum', icon: 'docs', group: 'Dokumentace' }] : []),
    ...(ctx.can('clients.read') ? [{ href: '/klienti', label: 'Klienti', icon: 'clients', group: 'Tým a obchod' }] : []),
    { href: '/nastaveni', label: 'Nastavení', icon: 'settings', group: 'Systém' },
  ];
  return (
    <AppShell nav={nav} user={ctx.user} org={ctx.org} orgs={ctx.orgs} roleName={ctx.role.name}>
      {children}
      <Toaster flash={flash} />
    </AppShell>
  );
}
