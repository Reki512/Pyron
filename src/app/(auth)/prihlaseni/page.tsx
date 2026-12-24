import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { loginAction } from '@/lib/actions/auth';
import { ActionForm, Field, Input, Submit } from '@/components/form';

export const metadata = { title: 'Přihlášení' };

export default async function Page() {
  if (await getSession()) redirect('/prehled');
  return (
    <div className="card">
      <div className="brand"><img src="/brand/mark.svg" alt="" /><span>Pyron</span></div>
      <p className="muted" style={{ textAlign: 'center', marginTop: 0 }}>Požární ochrana na jednom místě</p>
      <ActionForm action={loginAction}>
        <Field label="E-mail" name="email"><Input name="email" type="email" autoComplete="email" required autoFocus /></Field>
        <Field label="Heslo" name="password"><Input name="password" type="password" autoComplete="current-password" required /></Field>
        <Submit className="btn primary" pendingText="Přihlašuji…">Přihlásit se</Submit>
      </ActionForm>
      <p className="small" style={{ textAlign: "center", margin: "14px 0 6px" }}><Link href="/zapomenute-heslo">Zapomenuté heslo</Link></p>
      <p className="small muted" style={{ textAlign: 'center', marginBottom: 0 }}>Nemáte účet? <Link href="/registrace">Zaregistrujte se</Link></p>
    </div>
  );
}
