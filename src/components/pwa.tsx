'use client';
import { useEffect } from 'react';
/** Registrace service workeru; po každém načtení aplikace se obnoví uložený terénní režim. */
export function Pwa() { useEffect(() => { if (!('serviceWorker' in navigator)) return; const t = setTimeout(() => { navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then((r) => { try { const k = 'pyron.sw', d = new Date().toDateString(); if (localStorage.getItem(k) !== d) { localStorage.setItem(k, d); r.active?.postMessage('obnovit'); } } catch { /* bez úložiště */ } }).catch(() => {}); }, 2500); return () => clearTimeout(t); }, []); return null; }
/** Odhlášení smaže data terénního režimu; na neodeslané změny upozorní. */
export async function beforeLogout(e: React.FormEvent<HTMLFormElement>) { const f = e.currentTarget; if (f.dataset.ok) return; e.preventDefault(); const { pending, wipe } = await import('./field/db'); const n = await pending(); if (n && !confirm(`V tomto zařízení je ${n} neodeslaných změn z terénu. Odhlášením se smažou. Opravdu se odhlásit?`)) return; await wipe(); f.dataset.ok = '1'; f.submit(); }
