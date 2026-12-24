'use client';
import { useActionState, useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import type { FormState } from '@/lib/actions/auth';
import { toast } from './toaster';
type R = (NonNullable<FormState> & { token?: string }) | undefined;
/** Formulář, který po úspěchu jednou zobrazí tajný token nebo odkaz. */
export function TokenForm({ action, fields, submit, render }: { action: (s: R, fd: FormData) => Promise<R>; fields: { k: string; l: string; o?: { v: string; l: string }[] }[]; submit: string; render?: 'ical' }) {
  const [st, act, pend] = useActionState(action, undefined); const [host, setHost] = useState(''); useEffect(() => setHost(window.location.host), []); useEffect(() => { if (st?.error) toast(st.error, 'bad'); }, [st]); const val = st?.token ? (render === 'ical' ? `https://${host}/api/kalendar/${st.token}.ics` : st.token) : '';
  return <form action={act} className="form">{fields.map((f) => <div key={f.k} className="field"><label htmlFor={'t-' + f.k}>{f.l}</label>{f.o ? <select id={'t-' + f.k} className="input" name={f.k}>{f.o.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select> : <input id={'t-' + f.k} className="input" name={f.k} />}{st?.fieldErrors?.[f.k] && <span className="err">{st.fieldErrors[f.k]}</span>}</div>)}
    <div className="form-actions"><button className="btn primary" disabled={pend}>{pend ? 'Vytvářím…' : submit}</button></div>{val && <div className="notice"><b>Uložte si {render === 'ical' ? 'odkaz' : 'token'}, znovu se nezobrazí:</b><code className="token">{val}</code><button type="button" className="btn sm" onClick={() => navigator.clipboard.writeText(val).then(() => toast('Zkopírováno.'))}><Copy />Kopírovat</button>{render === 'ical' && <p className="small" style={{ marginBottom: 0 }}>Google Kalendář: Jiné kalendáře → Z adresy URL. Outlook: Přidat kalendář → Odebírat z webu. iPhone: Nastavení → Kalendář → Účty → Přidat odebíraný kalendář.</p>}</div>}</form>;
}
