import Link from 'next/link';
import { Fragment } from 'react';

export function PageHead({ title, sub, crumbs, children }: { title: string; sub?: React.ReactNode; crumbs?: { href?: string; label: string }[]; children?: React.ReactNode }) {
  return (
    <>
      {crumbs && crumbs.length > 0 && (
        <nav className="crumbs" aria-label="Drobečková navigace">
          {crumbs.map((c, i) => (
            <Fragment key={i}>{i > 0 && <span aria-hidden>/</span>}{c.href ? <Link href={c.href}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}</Fragment>
          ))}
        </nav>
      )}
      <div className="page-head">
        <div><h1>{title}</h1>{sub && <div className="sub">{sub}</div>}</div>
        {children && <div className="actions">{children}</div>}
      </div>
    </>
  );
}

export function Empty({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return <div className="empty"><h3>{title}</h3>{children && <p style={{ margin: 0 }}>{children}</p>}{action}</div>;
}

export function Badge({ tone = '', children }: { tone?: string; children: React.ReactNode }) {
  return <span className={'badge ' + tone}>{children}</span>;
}

export function Tabs({ base, tabs, active }: { base: string; tabs: { key: string; label: string }[]; active: string }) {
  return (
    <nav className="tabs" aria-label="Sekce">
      {tabs.map((t) => <Link key={t.key} href={t.key ? `${base}?tab=${t.key}` : base} className={active === t.key ? 'on' : ''} aria-current={active === t.key ? 'page' : undefined}>{t.label}</Link>)}
    </nav>
  );
}
