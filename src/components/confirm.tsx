'use client';
import { useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { useRouter } from 'next/navigation';
import type { ActionResult } from '@/lib/actions/auth';

/** Zavře dialog po dokončení akce (server action běží jako nativní akce formuláře – spolehlivé přesměrování). */
function Actions({ onDone, danger, confirmLabel, onCancel }: { onDone: () => void; danger: boolean; confirmLabel: string; onCancel: () => void }) {
  const { pending } = useFormStatus();
  const was = useRef(false);
  useEffect(() => { if (pending) was.current = true; else if (was.current) onDone(); }, [pending, onDone]);
  return (
    <div className="form-actions">
      <button type="button" className="btn" onClick={onCancel} autoFocus disabled={pending}>Zrušit</button>
      <button type="submit" className={'btn ' + (danger ? 'danger' : 'primary')} disabled={pending} aria-busy={pending}>{pending ? 'Probíhá…' : confirmLabel}</button>
    </div>
  );
}

/** Tlačítko s potvrzovacím dialogem, které odešle formulář na server action. */
export function ConfirmButton({ action, fields, label, title, text, confirmLabel = 'Potvrdit', className = 'btn danger sm', danger = true }: {
  action: (fd: FormData) => Promise<ActionResult>; fields: Record<string, string>; label: React.ReactNode; title: string; text: string; confirmLabel?: string; className?: string; danger?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>
      {open && (
        <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="cf-t">
            <h2 id="cf-t">{title}</h2>
            <p className="muted" style={{ margin: 0 }}>{text}</p>
            <form action={async (fd) => { const r = await action(fd); if (r && r.redirect) router.push(r.redirect); }}>
              {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
              <Actions onDone={() => setOpen(false)} onCancel={() => setOpen(false)} danger={danger} confirmLabel={confirmLabel} />
            </form>
          </div>
        </div>
      )}
    </>
  );
}
