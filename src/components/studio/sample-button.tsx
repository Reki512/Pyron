'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { House } from 'lucide-react';
import { sampleHouseAction } from '@/lib/actions/objects';
/** Vloží vzorový rodinný dům a rovnou ho otevře v daném studiu. */
export function SampleButton({ base = '/studio/3d', className = 'btn' }: { base?: string; className?: string }) {
  const [busy, go] = useTransition(), [err, setErr] = useState(''); const r = useRouter();
  return <><button type="button" className={className} disabled={busy} aria-busy={busy} onClick={() => go(async () => { setErr(''); const x = await sampleHouseAction(base); if (x.error) setErr(x.error); else if (x.redirect) r.push(x.redirect); })}><House size={16} />{busy ? 'Připravuji dům…' : 'Otevřít vzorový rodinný dům'}</button>{err && <span className="small" role="alert" style={{ color: 'var(--bad)' }}>{err}</span>}</>;
}
