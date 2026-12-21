import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { signupAction } from '@/lib/actions/auth';
import { ActionForm, Field, Input, Submit } from '@/components/form';

export const metadata = { title: 'Registrace' };

export default async function Page() {
  if (await getSession()) redirect('/prehled');
  return (
    <div className="card">
      <div className="brand"><img src="/brand/mark.svg" alt="" /><span>Pyron</span></div>
      <h1 style={{ fontSize: 20, textAlign: 'center', marginBottom: 16 }}>Vytvořit účet</h1>
      <ActionForm action={signupAction}>
        <Field label="Jméno a příjmení" name="name"><Input name="name" autoComplete="name" required /></Field>
        <Field label="E-mail" name="email"><Input name="email" type="email" autoComplete="email" required /></Field>
        <Field label="Heslo" name="password" help="Alespoň 10 znaků."><Input name="password" type="password" autoComplete="new-password" required minLength={10} /></Field>
        <Submit pendingText="Vytvářím účet…">Zaregistrovat se</Submit>
      </ActionForm>
      <p className="small muted" style={{ textAlign: 'center', marginBottom: 0 }}>Už máte účet? <Link href="/prihlaseni">Přihlaste se</Link></p>
    </div>
  );
}
