'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { jobStateAction } from '@/lib/actions/fire';
import { mmss } from '@/lib/format';
type St = NonNullable<Awaited<ReturnType<typeof jobStateAction>>>;
/** Živý stav výpočtu; po dokončení načte výsledky. */
export function JobLive({ id, init, end }: { id: string; init: St; end: number }) { const [s, setS] = useState(init); const router = useRouter(); useEffect(() => { if (!['ceka', 'bezi'].includes(s.status)) return; const t = setInterval(async () => { if (document.hidden) return; const n = await jobStateAction(id).catch(() => null); if (!n) return; setS(n); if (!['ceka', 'bezi'].includes(n.status)) router.refresh(); }, 10000); return () => clearInterval(t); }, [id, s.status, router]);
  return <section className="card"><div className="row"><h2 className="grow">{s.cancel && s.status === 'bezi' ? 'Zastavuje se…' : s.status === 'ceka' ? 'Čeká na volný výpočetní počítač' : `Počítá se ${Math.round(s.progress)} %`}</h2>{s.sim != null && <span className="muted">simulovaný čas {mmss(s.sim)} z {mmss(end)}</span>}</div><div className="progress" role="progressbar" aria-valuenow={Math.round(s.progress)} aria-valuemin={0} aria-valuemax={100} style={{ margin: '12px 0' }}><i style={{ width: `${s.status === 'ceka' ? 0 : Math.max(1, s.progress)}%` }} /></div><p className="small muted">Stránku můžete zavřít. Až výpočet skončí, dostanete oznámení.</p>{s.log && <details><summary className="small">Výpis z FDS</summary><pre className="log">{s.log.split('\n').slice(-40).join('\n')}</pre></details>}</section>; }
