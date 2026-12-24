'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard, Building2, Users, FileText, Flame, Settings, Search, Menu, PanelLeftClose, PanelLeftOpen,
  Moon, Sun, LogOut, ChevronDown, Shield, History, UserCog, Plus, Bell, CalendarDays, CheckSquare, FireExtinguisher, ClipboardCheck, TriangleAlert, ShieldAlert,
  Siren, Timer, Ruler, Box, Layers, Wind, GitCompare, FileCheck, Package, Scale, FileStack, ChartColumn, Briefcase, FileSignature, Receipt, IdCard, GraduationCap, Plug, MessageSquare, QrCode, HardHat, Grid2x2, CircleHelp,
 } from 'lucide-react';
import { CommandPalette } from './palette';
import { beforeLogout, Pwa } from './pwa';

import type { NavItem } from '@/lib/nav';
export type { NavItem };
const ICONS: Record<string, React.ComponentType<{ size?: number }>> = {
  dashboard: LayoutDashboard, objects: Building2, clients: Users, docs: FileText, evac: Flame, settings: Settings, help: CircleHelp,
  users: UserCog, roles: Shield, audit: History, calendar: CalendarDays, task: CheckSquare, asset: FireExtinguisher, inspection: ClipboardCheck, defect: TriangleAlert, risk: ShieldAlert, incident: Siren, drill: Timer, plan: Ruler, cube: Box, twin: Layers,
  fire: Wind, combine: GitCompare, pbr: FileCheck, material: Package, law: Scale, template: FileStack, report: ChartColumn, job: Briefcase, quote: FileSignature, contract: FileSignature, invoice: Receipt, employee: IdCard, academy: GraduationCap, plug: Plug, shield: Shield, chat: MessageSquare, compartment: Grid2x2, field: HardHat,
};

/** Nápověda ke kapitole, která patří k otevřené stránce. */
function helpHref(map: [string, string][], path: string) { let id = '', n = 0; for (const [m, c] of map) if ((path === m || path.startsWith(m + '/')) && m.length > n) { id = c; n = m.length; } return id ? `/napoveda/${id}` : '/napoveda'; }

export function AppShell({ nav, user, org, orgs, roleName, children, unread, add, client, helpMap }: {
  helpMap: [string, string][];
  nav: NavItem[]; user: { email: string; name: string | null }; org: { id: string; name: string }; orgs: { id: string; name: string }[];
  roleName: string; children: React.ReactNode; unread: number; add: { href: string; label: string }[]; client: boolean;
}) {
  const path = usePathname();
  const router = useRouter();
  const help = helpHref(helpMap, path);
  const [collapsed, setCollapsed] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [menu, setMenu] = useState<null | 'user' | 'org' | 'add'>(null);
  const [theme, setTheme] = useState<'light' | 'dark' | null>(null);
  const [closed, setClosed] = useState<string[]>(['Studio', 'Dokumentace', 'Tým a obchod', 'Systém']);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { const c = localStorage.getItem('pyron.nav'); if (c) setClosed(JSON.parse(c)); setCollapsed(localStorage.getItem('pyron.sidebar') === '1'); const t = localStorage.getItem('pyron.theme'); if (t === 'light' || t === 'dark') setTheme(t); } catch {}
  }, []);
  useEffect(() => { setNavOpen(false); setMenu(null); }, [path]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((v) => !v); }
      else if (e.key === 'Escape') { setMenu(null); setNavOpen(false); }
      else if (e.key === '/' && !(e.target as HTMLElement).closest('input,textarea,select,[contenteditable]')) { e.preventDefault(); setPalette(true); }
    };
    const onClick = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(null); };
    window.addEventListener('keydown', onKey); window.addEventListener('mousedown', onClick);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('mousedown', onClick); };
  }, []);

  const toggleCollapse = useCallback(() => setCollapsed((c) => { try { localStorage.setItem('pyron.sidebar', c ? '0' : '1'); } catch {} return !c; }), []);
  const applyTheme = (t: 'light' | 'dark') => {
    setTheme(t); document.documentElement.dataset.theme = t; try { localStorage.setItem('pyron.theme', t); } catch {}
  };
  const isDark = theme === 'dark' || (theme === null && typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  const best = nav.filter((n) => path === n.href || path.startsWith(n.href + '/')).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const isOn = (h: string) => h === best;
  const groups = Array.from(new Set(nav.map((n) => n.group)));
  const initials = (user.name || user.email).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join('');

  return (
    <div className={'shell' + (collapsed ? ' collapsed' : '') + (navOpen ? ' nav-open' : '')}>
      <aside className="sidebar" aria-label="Hlavní navigace">
        <Link href={client ? '/portal' : '/prehled'} className="brand"><img src="/brand/mark.svg" alt="" /><span>Pyron</span></Link>
        {groups.map((g) => { const act = nav.some((n) => n.group === g && isOn(n.href)); const open = collapsed || client || act || !closed.includes(g); return (
          <nav key={g} className="nav-group" aria-label={g}>
            <button type="button" className="nav-h" aria-expanded={open} onClick={() => setClosed((c) => { const n = c.includes(g) ? c.filter((x) => x !== g) : [...c, g]; try { localStorage.setItem('pyron.nav', JSON.stringify(n)); } catch {} return n; })}>{g}{!client && <ChevronDown size={13} />}</button>
            {open && nav.filter((n) => n.group === g).map((n) => {
              const I = ICONS[n.icon] || LayoutDashboard;
              const on = isOn(n.href);
              return <Link key={n.href} href={n.href} className={'nav-item' + (on ? ' on' : '')} aria-current={on ? 'page' : undefined} title={collapsed ? n.label : undefined}><I size={18} /><span>{n.label}</span></Link>;
            })}
          </nav>
        ); })}
        <div className="side-foot">
          <button className="nav-item btn ghost desktop-only" style={{ justifyContent: collapsed ? 'center' : 'flex-start', height: 34, borderRadius: 10 }} onClick={toggleCollapse} aria-label={collapsed ? 'Rozbalit panel' : 'Sbalit panel'}>
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}<span>Sbalit panel</span>
          </button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <button className="btn icon ghost mobile-only" onClick={() => setNavOpen(true)} aria-label="Otevřít menu"><Menu size={18} /></button>
          <div ref={menuRef} className="row" style={{ flex: 1, flexWrap: 'nowrap', gap: 8 }}>
            <div className="rel">
              <button className="btn ghost" onClick={() => setMenu(menu === 'org' ? null : 'org')} aria-haspopup="menu" aria-expanded={menu === 'org'} aria-label={`Organizace: ${org.name}`}>
                <Building2 size={16} /><span className="desktop-only" style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis' }}>{org.name}</span><ChevronDown size={14} />
              </button>
              {menu === 'org' && (
                <div className="menu" role="menu" style={{ left: 0, right: 'auto' }}>
                  <div className="small dim" style={{ padding: '4px 10px' }}>Organizace</div>
                  {orgs.map((o) => (
                    <form key={o.id} action="/api/org/switch" method="post"><input type="hidden" name="org" value={o.id} />
                      <button type="submit" role="menuitem" aria-current={o.id === org.id}>{o.id === org.id ? '✓ ' : ''}{o.name}</button></form>
                  ))}
                  <hr /><Link href="/zalozit-organizaci" role="menuitem"><Plus size={14} /> Založit organizaci</Link>
                </div>
              )}
            </div>
            <button className="search-btn" onClick={() => setPalette(true)} aria-label="Hledat (Ctrl+K)"><Search size={16} /><span className="desktop-only">Hledat…</span><kbd className="desktop-only">Ctrl K</kbd></button>
            <div className="grow desktop-only" />
            {add.length > 0 && <div className="rel desktop-only"><button className="btn primary sm" onClick={() => setMenu(menu === 'add' ? null : 'add')} aria-haspopup="menu" aria-expanded={menu === 'add'}><Plus />Přidat</button>{menu === 'add' && <div className="menu" role="menu">{add.map((a) => <Link key={a.href} href={a.href} role="menuitem">{a.label}</Link>)}</div>}</div>}
            <Link className="btn icon ghost bell" href="/oznameni" aria-label={unread ? `Oznámení, ${unread} nepřečtených` : 'Oznámení'} title="Oznámení"><Bell size={18} />{unread > 0 && <span className="cnt">{unread > 99 ? '99+' : unread}</span>}</Link>
            <Link className="btn icon ghost desktop-only" href={help} aria-label="Nápověda k této stránce" title="Nápověda k této stránce"><CircleHelp size={18} /></Link>
            <button className="btn icon ghost" onClick={() => applyTheme(isDark ? 'light' : 'dark')} aria-label={isDark ? 'Světlý režim' : 'Tmavý režim'} title={isDark ? 'Světlý režim' : 'Tmavý režim'}>{isDark ? <Sun size={18} /> : <Moon size={18} />}</button>
            <div className="rel">
              <button className="avatar" onClick={() => setMenu(menu === 'user' ? null : 'user')} aria-label="Uživatelský účet" aria-haspopup="menu" aria-expanded={menu === 'user'}>{initials || '?'}</button>
              {menu === 'user' && (
                <div className="menu" role="menu">
                  <div style={{ padding: '6px 10px' }}><b>{user.name || user.email}</b><div className="small muted">{user.email}</div><div className="small dim">{roleName}</div></div>
                  <hr />
                  <Link href="/nastaveni/profil" role="menuitem"><UserCog size={14} /> Můj účet</Link>{!client && <Link href="/nastaveni" role="menuitem"><Settings size={14} /> Nastavení</Link>}
                  <Link href={help} role="menuitem"><CircleHelp size={14} /> Nápověda</Link>
                  <form action="/api/auth/logout" method="post" onSubmit={beforeLogout}><button type="submit" role="menuitem"><LogOut size={14} /> Odhlásit se</button></form>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="content" id="obsah">{children}</main>
      </div>
      <nav className="bottom-nav" aria-label="Rychlá navigace">{(client ? [['/portal', 'Přehled', LayoutDashboard], ['/zavady', 'Závady', TriangleAlert], ['/dokumenty', 'Dokumenty', FileText], ['/portal/zpravy', 'Zprávy', MessageSquare]] : [['/prehled', 'Přehled', LayoutDashboard], ['/teren', 'V terénu', HardHat], ['/teren/sken', 'Skenovat', QrCode], ['/ukoly', 'Úkoly', CheckSquare]] as [string, string, typeof Bell][]).map(([h, l, I]) => { const J = I as typeof Bell; return <Link key={h as string} href={h as string} className={path === h || (h !== '/teren' && path.startsWith(h + '/')) ? 'on' : ''}><J size={20} />{l as string}</Link>; })}<button onClick={() => setNavOpen(true)}><Menu size={20} />Menu</button></nav>
      <Pwa />{palette && <CommandPalette nav={nav} add={add} onClose={() => setPalette(false)} onGo={(h) => { setPalette(false); router.push(h); }} />}
    </div>
  );
}
