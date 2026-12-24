import { cookies } from 'next/headers';
import { AppShell } from '@/components/shell';
import { helpMapFor } from '@/lib/manual';
import { Toaster } from '@/components/toaster';
import { q } from '@/lib/org';
import { buildNav } from '@/lib/nav';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const d = await q(async (tx, ctx) => {
    // Připomínky termínů: přepočet nejvýš jednou za hodinu na organizaci
    const r = (await tx.query(`select refresh_my_due($1) rf, (select count(*)::int from notifications where user_id=auth.uid() and organization_id=$1 and read_at is null) unread, exists(select 1 from employees where user_id=auth.uid()) training, is_platform_admin() pa`, [ctx.org.id])).rows[0];
    return { ctx, ...r };
  }) as { ctx: Awaited<ReturnType<typeof import('@/lib/org').getOrgCtx>>; unread: number; training: boolean; pa: boolean };
  const { ctx } = d; const c = ctx.can;
  const flashRaw = (await cookies()).get('pyron_flash')?.value; const flash = flashRaw ? decodeURIComponent(flashRaw) : null;
  const add = ctx.clientScope ? [] : [c('defects.write') && { href: '/zavady/novy', label: 'Závada' }, c('inspections.write') && { href: '/kontroly/novy', label: 'Kontrola' }, c('assets.write') && { href: '/zarizeni/novy', label: 'Zařízení' }, c('tasks.write') && { href: '/ukoly/novy', label: 'Úkol' }, c('objects.write') && { href: '/objekty/novy', label: 'Budova' }, c('clients.write') && { href: '/klienti?novy=1', label: 'Klient' }, c('documents.write') && { href: '/dokumenty?nahrat=1', label: 'Dokument' }, c('crm.write') && { href: '/zakazky/novy', label: 'Zakázka' }].filter((x): x is { href: string; label: string } => !!x);
  return <AppShell helpMap={helpMapFor(!!ctx.clientScope)} nav={buildNav(ctx, d.training, d.pa)} user={ctx.user} org={ctx.org} orgs={ctx.orgs} roleName={ctx.role.name} unread={d.unread} add={add} client={!!ctx.clientScope}>{children}<Toaster flash={flash} /></AppShell>;
}
