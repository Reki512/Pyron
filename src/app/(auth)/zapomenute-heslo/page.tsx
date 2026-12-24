import Link from 'next/link';
import { ActionForm, Field, Input, Submit } from '@/components/form';
import { resetRequestAction } from '@/lib/actions/auth';
export const metadata = { title: 'Zapomenuté heslo' };
export default function Page() { return <div className="card"><div className="brand"><img src="/brand/mark.svg" alt="" /><span>Pyron</span></div><ActionForm action={resetRequestAction}><Field label="E-mail" name="email" help="Pošleme vám odkaz pro nastavení nového hesla."><Input name="email" type="email" autoComplete="email" required /></Field><Submit pendingText="Odesílám…">Poslat odkaz</Submit></ActionForm><p className="small muted" style={{ textAlign: 'center', marginBottom: 0 }}><Link href="/prihlaseni">Zpět na přihlášení</Link></p></div>; }
