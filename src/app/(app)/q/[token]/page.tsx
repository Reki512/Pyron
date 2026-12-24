import Link from 'next/link';
import { redirect } from 'next/navigation';
import { q } from '@/lib/org';
import { UUID } from '@/lib/entity';
import { Empty } from '@/components/page';
/** Cíl QR kódu. Vyžaduje přihlášení; zařízení cizí organizace se nezobrazí. */
export default async function Page({ params }: { params: Promise<{ token: string }> }) { const { token } = await params; const id = UUID.test(token) ? await q(async (tx) => (await tx.query('select id from assets where qr_token=$1', [token])).rows[0]?.id) : null; if (id) redirect(`/zarizeni/${id}`); return <section className="card"><Empty title="Zařízení nenalezeno" action={<Link className="btn" href="/teren/sken">Naskenovat znovu</Link>}>Kód nepatří žádnému zařízení, ke kterému máte přístup. Pokud pracujete ve více organizacích, přepněte tu správnou nahoře.</Empty></section>; }
