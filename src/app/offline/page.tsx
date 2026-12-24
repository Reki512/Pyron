export const dynamic = 'force-static';
export const metadata = { title: 'Bez připojení' };
export default function Page() { return <main className="auth"><section className="card" style={{ maxWidth: 420, textAlign: 'center' }}><h1>Jste bez připojení</h1><p className="muted">Tahle stránka potřebuje internet. Kontroly, úkoly a závady můžete zapisovat i offline v terénním režimu.</p><div className="row" style={{ justifyContent: 'center' }}><a className="btn primary" href="/teren">Otevřít terénní režim</a><a className="btn" href="">Zkusit znovu</a></div></section></main>; }
