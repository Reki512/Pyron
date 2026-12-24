import type { OrgCtx } from './org';
import { ENTITIES } from './modules';
export type NavItem = { href: string; label: string; icon: string; group: string };
/** Navigace podle oprávnění a tarifu. Klientský přístup má vlastní, zjednodušené menu. */
export function buildNav(ctx: OrgCtx, training: boolean, platform: boolean): NavItem[] {
  const g = (group: string, ...i: ([string, string, string] | false)[]): NavItem[] => i.filter((x): x is [string, string, string] => !!x).map(([href, label, icon]) => ({ href, label, icon, group })); const c = ctx.can; const e = (slug: string): [string, string, string] | false => { const d = ENTITIES.find((x) => x.slug === slug)!; return c(d.perm + '.read') && [`/${slug}`, d.title, d.icon]; };
  if (ctx.clientScope) return [...g('Přehled', ['/portal', 'Přehled', 'dashboard'], c('objects.read') && ['/objekty', 'Moje objekty', 'objects'], ['/portal/zpravy', 'Zprávy', 'chat']), ...g('Požární ochrana', e('zarizeni'), e('kontroly'), e('zavady'), e('rizika')), ...g('Podklady', c('documents.read') && ['/dokumenty', 'Dokumenty', 'docs'], c('simulations.read') && ['/portal/simulace', 'Výsledky simulací', 'fire'], c('reports.read') && ['/reporty', 'Reporty', 'report']), ...g('Zakázky', ['/portal/zakazky', 'Zakázky', 'job'], c('quotes.read') && ['/portal/nabidky', 'Nabídky', 'quote'], c('finance.read') && ['/portal/faktury', 'Faktury', 'invoice']), ...g('Účet', ['/nastaveni/profil', 'Můj účet', 'settings'], ['/napoveda', 'Nápověda', 'help'])];
  return [
    ...g('Přehled', ['/prehled', 'Přehled', 'dashboard'], c('objects.read') && ['/objekty', 'Objekty', 'objects'], c('tasks.read') && ['/kalendar', 'Kalendář', 'calendar'], ['/ukoly', 'Úkoly', 'task'], c('inspections.write') && ['/teren', 'V terénu', 'field'], (training || !c('academy.read')) && ['/moje-skoleni', 'Moje školení', 'academy']),
    ...g('Požární ochrana', e('zarizeni'), e('kontroly'), e('zavady'), e('rizika'), e('incidenty'), e('cviceni')),
    ...g('Studio', c('plans.read') && ['/studio/pudorys', 'Půdorysy 2D', 'plan'], c('plans.read') && ['/studio/3d', '3D model', 'cube'], c('plans.read') && ['/studio/dvojce', 'Digitální dvojče', 'twin'], c('simulations.read') && ['/studio/pozar', 'Simulace požáru', 'fire'], c('simulations.read') && ['/studio/evakuace', 'Simulace evakuace', 'evac'], c('simulations.read') && ['/studio/kombinace', 'Porovnání simulací', 'combine'], e('pbr'), e('materialy')),
    ...g('Dokumentace', c('documents.read') && ['/dokumenty', 'Dokumenty', 'docs'], e('legislativa'), e('sablony'), c('reports.read') && ['/reporty', 'Reporty', 'report']),
    ...g('Tým a obchod', c('clients.read') && ['/klienti', 'Klienti', 'clients'], e('zakazky'), e('nabidky'), e('faktury'), e('zamestnanci'), e('academy')),
    ...g('Systém', c('integrations.manage') && ['/integrace', 'Integrace', 'plug'], ['/nastaveni', 'Nastavení', 'settings'], ['/napoveda', 'Nápověda', 'help'], platform && ['/platforma', 'Správa platformy', 'shield']),
  ];
}
