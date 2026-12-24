'use client';
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { FormState } from '@/lib/actions/auth';
import { toast } from './toaster';

type Action = (s: FormState, fd: FormData) => Promise<FormState>;

/** Formulář napojený na server action: chyby polí, souhrnná chyba, toast po úspěchu. */
export function ActionForm({ action, children, className = 'form', resetOnOk, onOk, transform, ...rest }:
  { action: Action; children: React.ReactNode; className?: string; resetOnOk?: boolean; onOk?: () => void; transform?: (fd: FormData) => Promise<FormData> } & Omit<React.FormHTMLAttributes<HTMLFormElement>, 'action'>) {
  const [state, formAction, actionPending] = useActionState(action, undefined);
  const [busy, setBusy] = useState(false);
  const pending = actionPending || busy;
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (state?.redirect) { router.push(state.redirect); return; }
    if (state?.ok) { toast(state.ok); if (resetOnOk) ref.current?.reset(); onOk?.(); }
    if (state?.error) toast(state.error, 'bad');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    // Odeslání přes onSubmit: React by jinak po akci vyprázdnil formulář a uživatel by při chybě validace přišel o data.
    <form ref={ref} method="post" className={className} noValidate {...rest} aria-busy={pending}
      onSubmit={async (e) => {
        e.preventDefault(); if (pending) return;
        let fd = new FormData(e.currentTarget);
        if (transform) {
          setBusy(true);
          try { fd = await transform(fd); } catch (err) { toast((err as Error).message || 'Operace se nezdařila.', 'bad'); setBusy(false); return; }
          setBusy(false);
        }
        startTransition(() => formAction(fd));
      }}>
      <Pending.Provider value={pending}>
      <FieldErrors.Provider value={state?.fieldErrors || {}}>
        {state?.error && <div className="form-error" role="alert">{state.error}</div>}
        {state?.done ? <div className="notice" role="status">{state.ok}</div> : children}
      </FieldErrors.Provider>
      </Pending.Provider>
    </form>
  );
}

export const FieldErrors = createContext<Record<string, string>>({});
const Pending = createContext(false);

export function Field({ label, name, help, children, required }: { label: string; name: string; help?: string; children?: React.ReactNode; required?: boolean }) {
  const errs = useContext(FieldErrors);
  const e = errs[name];
  return (
    <div className="field">
      <label htmlFor={`f-${name}`}>{label}{required && <span aria-hidden className="dim"> *</span>}</label>
      {children}
      {help && !e && <span className="help">{help}</span>}
      {e && <span className="err" role="alert">{e}</span>}
    </div>
  );
}

export function Input({ name, ...p }: { name: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const errs = useContext(FieldErrors);
  return <input id={`f-${name}`} name={name} className="input" aria-invalid={errs[name] ? true : undefined} {...p} />;
}
export function Textarea({ name, ...p }: { name: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const errs = useContext(FieldErrors);
  return <textarea id={`f-${name}`} name={name} className="input" aria-invalid={errs[name] ? true : undefined} {...p} />;
}
export function Select({ name, children, ...p }: { name: string; children: React.ReactNode } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const errs = useContext(FieldErrors);
  return <select id={`f-${name}`} name={name} className="input" aria-invalid={errs[name] ? true : undefined} {...p}>{children}</select>;
}

export function Submit({ children, className = 'btn primary', pendingText = 'Ukládám…' }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const pending = useContext(Pending);
  // Do hydratace je tlačítko neaktivní – formulář se nikdy neodešle nativně (např. s heslem v URL).
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return <button type="submit" className={className} disabled={pending || !ready} aria-busy={pending}>{pending ? pendingText : children}</button>;
}
