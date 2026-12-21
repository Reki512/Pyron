'use server';
import { z } from 'zod';
import { headers } from 'next/headers';
import { signIn, signUp } from '../auth';

export type FormState = { error?: string; fieldErrors?: Record<string, string>; ok?: string; redirect?: string; done?: boolean } | undefined;
/** Výsledek akce z potvrzovacího dialogu: volitelné přesměrování řízené klientem. */
export type ActionResult = void | { redirect?: string };

const loginSchema = z.object({ email: z.email('Zadejte platný e-mail'), password: z.string().min(1, 'Zadejte heslo') });
export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = loginSchema.safeParse({ email: fd.get('email'), password: fd.get('password') });
  if (!p.success) return { fieldErrors: Object.fromEntries(p.error.issues.map((i) => [String(i.path[0]), i.message])) };
  const err = await signIn(p.data.email, p.data.password);
  if (err) return { error: err };
  return { redirect: '/prehled' };
}

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Zadejte jméno').max(200),
  email: z.email('Zadejte platný e-mail'),
  password: z.string().min(10, 'Heslo musí mít alespoň 10 znaků').max(200),
});
export async function signupAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = signupSchema.safeParse({ name: fd.get('name'), email: fd.get('email'), password: fd.get('password') });
  if (!p.success) return { fieldErrors: Object.fromEntries(p.error.issues.map((i) => [String(i.path[0]), i.message])) };
  const h = await headers();
  const origin = h.get('origin') || `https://${h.get('host')}`;
  const r = await signUp(p.data.email, p.data.password, p.data.name, `${origin}/prihlaseni?potvrzeno=1`);
  if (r.error) return { error: r.error };
  if (r.confirm) return { ok: 'Účet byl vytvořen. Potvrďte prosím e-mail odkazem, který vám přišel, a pak se přihlaste.', done: true };
  return { redirect: '/zalozit-organizaci' };
}
