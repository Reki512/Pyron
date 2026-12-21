import { getOrgCtx } from '@/lib/org';
import { PageHead } from '@/components/page';
import { SettingsNav } from '@/components/settings-nav';

export default async function L({ children }: { children: React.ReactNode }) {
  const ctx = await getOrgCtx();
  const items = [{ href: '/nastaveni', label: 'Organizace' }, { href: '/nastaveni/uzivatele', label: 'Uživatelé' }, { href: '/nastaveni/role', label: 'Role a oprávnění' },
    ...(ctx.can('audit.read') ? [{ href: '/nastaveni/audit', label: 'Auditní historie' }] : [])];
  return (<><PageHead title="Nastavení" sub={ctx.org.name} crumbs={[{ href: '/prehled', label: 'Pyron' }, { label: 'Nastavení' }]} /><SettingsNav items={items} />{children}</>);
}
