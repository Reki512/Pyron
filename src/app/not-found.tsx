import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="auth"><div className="card empty"><h3>Stránka nenalezena</h3><p>Záznam neexistuje, byl smazán, nebo k němu nemáte přístup.</p><Link className="btn primary" href="/prehled">Zpět na dashboard</Link></div></main>
  );
}
