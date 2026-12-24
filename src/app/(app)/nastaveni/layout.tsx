import { getOrgCtx } from '@/lib/org';
import { PageHead } from '@/components/page';
import { SettingsNav } from '@/components/settings-nav';
export default async function L({ children }: { children: React.ReactNode }) { const c = await getOrgCtx(); if (c.clientScope) return <><PageHead title="Můj účet" />{children}</>;
  const items = [{ href: '/nastaveni', label: 'Organizace' }, { href: '/nastaveni/profil', label: 'Můj účet' }, { href: '/nastaveni/uzivatele', label: 'Uživatelé' }, { href: '/nastaveni/role', label: 'Role a oprávnění' }, ...(c.can('org.manage') ? [{ href: '/nastaveni/pole', label: 'Vlastní pole a kategorie' }] : []), { href: '/nastaveni/predplatne', label: 'Předplatné' }, ...(c.can('org.manage') ? [{ href: '/nastaveni/data', label: 'Data a zálohy' }] : []), ...(c.can('audit.read') ? [{ href: '/nastaveni/audit', label: 'Historie změn' }] : [])];
  return <><PageHead title="Nastavení" sub={c.org.name} crumbs={[{ href: '/prehled', label: 'Pyron' }, { label: 'Nastavení' }]} /><SettingsNav items={items} />{children}</>; }
