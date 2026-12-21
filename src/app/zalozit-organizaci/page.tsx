import { requireUser } from '@/lib/auth';
import { createOrgAction } from '@/lib/actions/org';
import { ActionForm, Field, Input, Submit } from '@/components/form';
import { Toaster } from '@/components/toaster';

export const metadata = { title: 'Založit organizaci' };

export default async function Page() {
  const user = await requireUser();
  return (
    <main className="auth">
      <div className="card">
        <div className="brand"><img src="/brand/mark.svg" alt="" /><span>Pyron</span></div>
        <h1 style={{ fontSize: 20, textAlign: 'center' }}>Založte organizaci</h1>
        <p className="muted small" style={{ textAlign: 'center' }}>Organizace odděluje data vaší firmy od ostatních. Stanete se jejím administrátorem a další kolegy přidáte v Nastavení.</p>
        <ActionForm action={createOrgAction}>
          <Field label="Název organizace" name="name" required><Input name="name" required autoFocus /></Field>
          <Field label="IČO" name="ico"><Input name="ico" inputMode="numeric" /></Field>
          <Field label="Adresa" name="address"><Input name="address" /></Field>
          <Submit pendingText="Zakládám…">Založit organizaci</Submit>
        </ActionForm>
        <form action="/api/auth/logout" method="post" style={{ textAlign: 'center', marginTop: 12 }}>
          <span className="small muted">Přihlášen(a) jako {user.email} · </span>
          <button className="btn ghost sm" type="submit">Odhlásit se</button>
        </form>
      </div>
      <Toaster />
    </main>
  );
}
